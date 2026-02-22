// ============================================
// SQL ESCAPE ROOM - BACKEND SERVER
// ============================================

const express = require('express');
const path = require('path');
const fs = require('fs');
const alasql = require('alasql');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const questions = require('./questions');

const app = express();
const PORT = process.env.PORT || 3000;

// ============================================
// LEADERBOARD STORAGE
// ============================================
const LEADERBOARD_PATH = path.join(__dirname, '../leaderboard.json');

function loadLeaderboard() {
    try {
        if (fs.existsSync(LEADERBOARD_PATH)) {
            return JSON.parse(fs.readFileSync(LEADERBOARD_PATH, 'utf-8'));
        }
    } catch (e) { /* ignore corrupt file */ }
    return [];
}

function saveLeaderboard(entries) {
    fs.writeFileSync(LEADERBOARD_PATH, JSON.stringify(entries, null, 2));
}

// ============================================
// MIDDLEWARE
// ============================================
app.use(cors());
app.use(express.json());

// Rate limit the check endpoint — 10 attempts per minute per IP
const checkLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 10,
    message: { error: 'Too many attempts. Wait a moment before trying again.' },
    standardHeaders: true,
    legacyHeaders: false,
});

// Serve React landing page build if it exists (production unified deploy)
const reactBuildPath = path.join(__dirname, '../../dist');
if (fs.existsSync(reactBuildPath)) {
    app.use('/landing', express.static(reactBuildPath));
    // SPA fallback for landing page routes
    app.get('/landing/*', (req, res) => {
        res.sendFile(path.join(reactBuildPath, 'index.html'));
    });
}

// Serve game static files
app.use(express.static(path.join(__dirname, '../public')));

// ============================================
// API ENDPOINTS
// ============================================

/**
 * GET /api/question/:id
 * Returns question metadata WITHOUT correct answer, hint, or row data
 */
app.get('/api/question/:id', (req, res) => {
    const questionId = parseInt(req.params.id, 10);
    const question = questions.find(q => q.id === questionId);

    if (!question) {
        return res.status(404).json({ error: 'Question not found' });
    }

    // Strip sensitive data — hint is now gated behind /api/hint
    const safeQuestion = {
        id: question.id,
        level: question.level,
        title: question.title,
        gatekeeperMessage: question.gatekeeperMessage,
        tables: {}
    };

    if (question.tables) {
        Object.keys(question.tables).forEach(tableName => {
            safeQuestion.tables[tableName] = {
                columns: question.tables[tableName].columns
            };
        });
    }

    res.json(safeQuestion);
});

/**
 * GET /api/hint/:id
 * Returns the hint for a question (client applies score penalty)
 */
app.get('/api/hint/:id', (req, res) => {
    const questionId = parseInt(req.params.id, 10);
    const question = questions.find(q => q.id === questionId);

    if (!question) {
        return res.status(404).json({ error: 'Question not found' });
    }

    res.json({ hint: question.hint });
});

/**
 * POST /api/check
 * Validates user SQL query against correct answer using sandboxed execution
 */
app.post('/api/check', checkLimiter, (req, res) => {
    const { id, userAnswer } = req.body;

    if (!id || typeof userAnswer !== 'string') {
        return res.status(400).json({ error: 'Missing id or userAnswer' });
    }

    const question = questions.find(q => q.id === parseInt(id, 10));

    if (!question) {
        return res.status(404).json({ error: 'Question not found' });
    }

    // Block dangerous commands
    const blockedPatterns = /\b(DROP|DELETE|INSERT|UPDATE|ALTER|CREATE|TRUNCATE)\b/i;
    if (blockedPatterns.test(userAnswer)) {
        return res.json({ correct: false, error: 'Unauthorized command detected' });
    }

    // Only allow single statements
    const trimmed = userAnswer.trim().replace(/;$/, '');
    if (trimmed.includes(';')) {
        return res.json({ correct: false, error: 'Only single SQL statements are allowed' });
    }

    let dbId = null;

    try {
        dbId = `sandbox_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        alasql(`CREATE DATABASE ${dbId}`);

        if (question.tables) {
            Object.entries(question.tables).forEach(([tableName, tableData]) => {
                alasql(`CREATE TABLE ${dbId}.${tableName}`);
                tableData.rows.forEach(row => {
                    alasql(`INSERT INTO ${dbId}.${tableName} VALUES ?`, [row]);
                });
            });
        }

        let userResult;
        try {
            alasql(`USE ${dbId}`);
            userResult = alasql(userAnswer);
        } catch (sqlErr) {
            cleanup(dbId);
            return res.json({
                correct: false,
                error: `SQL Error: ${sqlErr.message.split('\n')[0]}`
            });
        }

        const correctResult = alasql(question.correctAnswer);
        const isCorrect = JSON.stringify(userResult) === JSON.stringify(correctResult);

        cleanup(dbId);

        if (isCorrect) {
            const accessCode = Math.floor(1000 + Math.random() * 9000).toString();
            res.json({ correct: true, unlockCode: accessCode });
        } else {
            res.json({ correct: false, error: 'Result mismatch' });
        }

    } catch (err) {
        console.error('Sandbox Error:', err.message);
        cleanup(dbId);
        res.status(500).json({ error: 'Execution error' });
    }
});

/**
 * GET /api/total
 * Returns total number of questions
 */
app.get('/api/total', (req, res) => {
    res.json({ total: questions.length });
});

/**
 * GET /api/leaderboard
 * Returns top 20 scores
 */
app.get('/api/leaderboard', (req, res) => {
    const entries = loadLeaderboard();
    res.json(entries.slice(0, 20));
});

/**
 * POST /api/leaderboard
 * Submit a score
 */
app.post('/api/leaderboard', (req, res) => {
    const { name, score, time } = req.body;

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
        return res.status(400).json({ error: 'Name is required' });
    }
    if (typeof score !== 'number' || typeof time !== 'number') {
        return res.status(400).json({ error: 'Invalid score or time' });
    }

    const entries = loadLeaderboard();
    entries.push({
        name: name.trim().substring(0, 30),
        score,
        time,
        date: new Date().toISOString()
    });

    // Sort by score desc, then time asc (faster is better)
    entries.sort((a, b) => b.score - a.score || a.time - b.time);

    // Keep top 100
    saveLeaderboard(entries.slice(0, 100));

    res.json({ success: true, rank: entries.findIndex(e => e.name === name.trim() && e.score === score) + 1 });
});

// ============================================
// UTILITIES
// ============================================
function cleanup(dbId) {
    if (dbId) {
        try {
            alasql(`DROP DATABASE IF EXISTS ${dbId}`);
        } catch (e) { /* ignore */ }
    }
}

// ============================================
// SERVER START
// ============================================
app.listen(PORT, () => {
    console.log(`🚀 SQL Escape Room running on http://localhost:${PORT}`);
    console.log(`📊 Questions loaded: ${questions.length}`);
});
