// ============================================
// SQL ESCAPE ROOM - BACKEND SERVER
// ============================================

const express = require('express');
const path = require('path');
const alasql = require('alasql');
const questions = require('./questions');

const app = express();
const PORT = process.env.PORT || 3000;

// ============================================
// MIDDLEWARE
// ============================================
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// ============================================
// API ENDPOINTS
// ============================================

/**
 * GET /api/question/:id
 * Returns question metadata WITHOUT correct answer or row data (Blind Sandbox Rule)
 */
app.get('/api/question/:id', (req, res) => {
    const questionId = parseInt(req.params.id, 10);
    const question = questions.find(q => q.id === questionId);

    if (!question) {
        return res.status(404).json({ error: 'Question not found' });
    }

    // Strip sensitive data: correctAnswer and all row data from tables
    const safeQuestion = {
        id: question.id,
        level: question.level,
        title: question.title,
        gatekeeperMessage: question.gatekeeperMessage,
        hint: question.hint,
        tables: {}
    };

    // Only expose table names and columns (schema), not row data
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
 * POST /api/check
 * Validates user SQL query against correct answer using sandboxed execution
 */
app.post('/api/check', (req, res) => {
    const { id, userAnswer } = req.body;

    // Input validation
    if (!id || typeof userAnswer !== 'string') {
        return res.status(400).json({ error: 'Missing id or userAnswer' });
    }

    const question = questions.find(q => q.id === parseInt(id, 10));

    if (!question) {
        return res.status(404).json({ error: 'Question not found' });
    }

    // Block dangerous commands — check every statement, not just the overall string
    const blockedPatterns = /\b(DROP|DELETE|INSERT|UPDATE|ALTER|CREATE|TRUNCATE)\b/i;
    if (blockedPatterns.test(userAnswer)) {
        return res.json({ correct: false, error: 'Unauthorized command detected' });
    }

    // Only allow single statements (no semicolon chaining)
    const trimmed = userAnswer.trim().replace(/;$/, '');
    if (trimmed.includes(';')) {
        return res.json({ correct: false, error: 'Only single SQL statements are allowed' });
    }

    let dbId = null;

    try {
        // Create isolated sandbox database
        dbId = `sandbox_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        alasql(`CREATE DATABASE ${dbId}`);

        // Populate sandbox with question data — use db-scoped queries to avoid global USE
        if (question.tables) {
            Object.entries(question.tables).forEach(([tableName, tableData]) => {
                alasql(`CREATE TABLE ${dbId}.${tableName}`);
                tableData.rows.forEach(row => {
                    alasql(`INSERT INTO ${dbId}.${tableName} VALUES ?`, [row]);
                });
            });
        }

        // Execute user query against the sandbox db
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

        // Execute golden query against same sandbox
        const correctResult = alasql(question.correctAnswer);

        // Compare results
        const isCorrect = JSON.stringify(userResult) === JSON.stringify(correctResult);

        // Cleanup
        cleanup(dbId);

        if (isCorrect) {
            // Generate random 4-digit access code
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

// ============================================
// UTILITIES
// ============================================
function cleanup(dbId) {
    if (dbId) {
        try {
            alasql(`DROP DATABASE IF EXISTS ${dbId}`);
        } catch (e) {
            // Ignore cleanup errors
        }
    }
}

// ============================================
// SERVER START
// ============================================
app.listen(PORT, () => {
    console.log(`🚀 SQL Escape Room running on http://localhost:${PORT}`);
    console.log(`📊 Questions loaded: ${questions.length}`);
});
