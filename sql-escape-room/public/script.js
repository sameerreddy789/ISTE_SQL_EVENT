// ============================================
// SQL ESCAPE ROOM - GAME CONTROLLER
// ============================================

// Game Configuration
const CONFIG = {
    totalLevels: 5,
    initialTime: 900,
    pointsPerLevel: 100,
    hintPenalty: 25,
    apiBase: '/api'
};

// Game State
const state = {
    currentScreen: 'doorScreen',
    currentLevel: 1,
    timer: null,
    timerPaused: false,
    timeRemaining: CONFIG.initialTime,
    score: 0,
    isAnswerCorrect: false,
    currentQuestionData: null,
    currentUnlockCode: null,
    hintUsed: false,
    timeTaken: 0
};

// DOM Elements Cache
const elements = {};

function cacheElements() {
    elements.screens = {
        doorScreen: document.getElementById('doorScreen'),
        eventLandingScreen: document.getElementById('eventLandingScreen'),
        gameplayScreen: document.getElementById('gameplayScreen'),
        finalScreen: document.getElementById('finalScreen')
    };
    elements.topBar = document.getElementById('topBar');
    elements.currentLevelText = document.getElementById('currentLevelText');
    elements.countdownTimer = document.getElementById('countdownTimer');
    elements.levelTitle = document.getElementById('questionTitle');
    elements.levelBadge = document.getElementById('levelBadge');
    elements.questionText = document.getElementById('questionText');
    elements.datasetContainer = document.getElementById('datasetContainer');
    elements.answerSection = document.getElementById('answerSection');
    elements.answerInput = document.getElementById('answerInput');
    elements.unlockBtn = document.getElementById('unlockBtn');
    elements.nextLevelBtn = document.getElementById('nextLevelBtn');
    elements.feedback = document.getElementById('feedback');
    elements.successOverlay = document.getElementById('successOverlay');
    elements.accessCodeContainer = document.getElementById('accessCodeContainer');
    elements.accessCodeInput = document.getElementById('accessCodeInput');
    elements.hintBtn = document.getElementById('hintBtn');
    elements.hintDisplay = document.getElementById('hintDisplay');
    elements.hintText = document.getElementById('hintText');
}

// ============================================
// EVENT LISTENERS
// ============================================
function setupEventListeners() {
    document.getElementById('doorInteractBtn').addEventListener('click', handleDoorOpen);
    document.getElementById('enterArenaBtn').addEventListener('click', startArena);
    elements.unlockBtn.addEventListener('click', checkAnswer);
    elements.nextLevelBtn.addEventListener('click', goToNextLevel);
    elements.hintBtn.addEventListener('click', requestHint);
    document.getElementById('verifyCodeBtn').addEventListener('click', verifyAccessCode);

    elements.answerInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            checkAnswer();
        }
    });

    elements.accessCodeInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') verifyAccessCode();
    });

    document.getElementById('restartBtn').addEventListener('click', restartGame);
    document.getElementById('submitScoreBtn').addEventListener('click', submitScore);
    document.getElementById('playerNameInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') submitScore();
    });
}

// ============================================
// NAVIGATION
// ============================================
function showScreen(screenId) {
    Object.entries(elements.screens).forEach(([id, el]) => {
        if (id === screenId) {
            el.classList.remove('hidden');
            el.classList.add('active');
        } else {
            el.classList.add('hidden');
            el.classList.remove('active');
        }
    });
    state.currentScreen = screenId;
}

function handleDoorOpen() {
    document.querySelector('.door-system').classList.add('door-opening');
    setTimeout(() => showScreen('eventLandingScreen'), 1000);
}

function startArena() {
    showScreen('gameplayScreen');
    elements.topBar.classList.remove('hidden');
    startTimer();
    loadLevel(1);
}

// ============================================
// TIMER (with pause support)
// ============================================
function startTimer() {
    state.timer = setInterval(() => {
        if (state.timerPaused) return;
        state.timeRemaining--;
        updateTimerDisplay();
        if (state.timeRemaining <= 0) {
            clearInterval(state.timer);
            finishGame(false);
        }
    }, 1000);
}

function pauseTimer() { state.timerPaused = true; }
function resumeTimer() { state.timerPaused = false; }

function updateTimerDisplay() {
    const minutes = Math.floor(state.timeRemaining / 60);
    const seconds = state.timeRemaining % 60;
    elements.countdownTimer.textContent =
        `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    if (state.timeRemaining < 60) {
        elements.countdownTimer.style.color = 'var(--error)';
    }
}

// ============================================
// LEVEL LOADING
// ============================================
async function loadLevel(levelId) {
    try {
        const response = await fetch(`${CONFIG.apiBase}/question/${levelId}`);
        if (!response.ok) throw new Error('Level failed to load');
        const question = await response.json();
        state.currentQuestionData = question;
        state.currentLevel = levelId;
        renderLevelState(question);
    } catch (err) {
        console.error('Load Error:', err);
        showFeedback('ERROR LOADING LEVEL', 'error');
    }
}

function renderLevelState(q) {
    elements.currentLevelText.textContent = q.id;
    elements.levelTitle.textContent = q.title;
    elements.levelBadge.textContent = q.level;
    elements.questionText.textContent = q.gatekeeperMessage;
    renderSchemaInfo(q);

    state.isAnswerCorrect = false;
    state.currentUnlockCode = null;
    state.hintUsed = false;

    elements.answerSection.classList.remove('locked');
    elements.answerInput.value = '';
    elements.answerInput.disabled = false;
    elements.unlockBtn.disabled = false;
    elements.unlockBtn.textContent = "⚡ REQUEST ACCESS / EXECUTE";
    elements.unlockBtn.classList.remove('hidden', 'validating');
    elements.accessCodeContainer.classList.add('hidden');
    elements.accessCodeInput.value = '';
    elements.nextLevelBtn.classList.add('hidden');

    elements.hintBtn.classList.remove('hidden');
    elements.hintBtn.disabled = false;
    elements.hintBtn.textContent = '💡 REQUEST HINT (-25 PTS)';
    elements.hintDisplay.classList.add('hidden');
    elements.hintText.textContent = '';

    hideFeedback();
    resumeTimer();
}

function renderSchemaInfo(q) {
    elements.datasetContainer.innerHTML = '';
    const wrapper = document.createElement('div');
    wrapper.className = 'schema-wrapper';

    const header = document.createElement('div');
    header.className = 'schema-header';
    header.innerHTML = `<span class="schema-label">TARGET SYSTEM SCHEMA</span> <span class="schema-status">🔒 PROTECTED</span>`;
    wrapper.appendChild(header);

    const content = document.createElement('div');
    content.className = 'schema-content';
    if (q.tables) {
        content.innerHTML = Object.entries(q.tables)
            .map(([name, table]) => `
                <div class="table-def">
                    <span class="table-name">📁 ${name.toUpperCase()}</span>
                    <span class="columns">[ ${table.columns.join(', ')} ]</span>
                </div>
            `).join('');
    }
    wrapper.appendChild(content);
    elements.datasetContainer.appendChild(wrapper);
}

// ============================================
// HINT SYSTEM (-25 points penalty)
// ============================================
async function requestHint() {
    if (state.hintUsed) return;
    try {
        const response = await fetch(`${CONFIG.apiBase}/hint/${state.currentLevel}`);
        const data = await response.json();
        state.hintUsed = true;
        state.score = Math.max(0, state.score - CONFIG.hintPenalty);
        elements.hintText.textContent = data.hint;
        elements.hintDisplay.classList.remove('hidden');
        elements.hintBtn.disabled = true;
        elements.hintBtn.textContent = '🔓 HINT USED (-25 PTS)';
        showFeedback(`HINT REVEALED — ${CONFIG.hintPenalty} point penalty applied`, 'error');
    } catch (err) {
        showFeedback('FAILED TO LOAD HINT', 'error');
    }
}

// ============================================
// ANSWER CHECKING (timer paused during validation)
// ============================================
async function checkAnswer() {
    const query = elements.answerInput.value.trim();
    if (!query) return;

    pauseTimer();
    elements.unlockBtn.classList.add('validating');
    elements.unlockBtn.textContent = "🔍 VALIDATING ACCESS...";
    hideFeedback();

    try {
        await delay(1500);
        const response = await fetch(`${CONFIG.apiBase}/check`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: state.currentLevel, userAnswer: query })
        });
        const result = await response.json();

        if (result.correct) {
            state.currentUnlockCode = result.unlockCode;
            handleSuccess(result.unlockCode);
        } else {
            handleFailure(result.error || 'Query rejected');
            resumeTimer();
        }
    } catch (err) {
        showFeedback('CONNECTION INTERRUPTED', 'error');
        resetExecuteButton();
        resumeTimer();
    }
}

function handleSuccess(code) {
    const overlayTitle = document.querySelector('.overlay-title');
    overlayTitle.innerHTML = `ACCESS GRANTED<br><span style="color:#fff; font-size:0.8em;">CODE: ${code}</span>`;
    elements.successOverlay.classList.remove('hidden');

    setTimeout(() => {
        elements.successOverlay.classList.add('hidden');
        overlayTitle.textContent = "ACCESS GRANTED";
        showFeedback(`Security Clearance Verified. Enter Code: ${code}`, 'success');

        state.isAnswerCorrect = true;
        state.score += CONFIG.pointsPerLevel;
        elements.answerInput.disabled = true;
        elements.unlockBtn.classList.add('hidden');
        elements.hintBtn.classList.add('hidden');
        elements.accessCodeContainer.classList.remove('hidden');
        elements.accessCodeInput.focus();
        resumeTimer();
    }, 3000);
}

function handleFailure(errorMsg) {
    showFeedback(`ACCESS DENIED – ${errorMsg}`, 'error');
    resetExecuteButton();
}

function resetExecuteButton() {
    elements.unlockBtn.classList.remove('validating');
    elements.unlockBtn.textContent = "⚡ REQUEST ACCESS / EXECUTE";
}

// ============================================
// ACCESS CODE VERIFICATION
// ============================================
function verifyAccessCode() {
    const val = elements.accessCodeInput.value.trim();
    if (val === state.currentUnlockCode) {
        showFeedback('IDENTITY CONFIRMED. PROCEED.', 'success');
        elements.accessCodeContainer.classList.add('hidden');
        elements.nextLevelBtn.classList.remove('hidden');
        elements.nextLevelBtn.disabled = false;
        elements.nextLevelBtn.focus();
    } else {
        showFeedback('INVALID ACCESS CODE', 'error');
        elements.accessCodeInput.value = '';
        elements.accessCodeInput.focus();
    }
}

// ============================================
// LEVEL PROGRESSION & FINISH
// ============================================
function goToNextLevel() {
    if (state.currentLevel < CONFIG.totalLevels) {
        loadLevel(state.currentLevel + 1);
    } else {
        finishGame(true);
    }
}

function finishGame(success) {
    clearInterval(state.timer);
    showScreen('finalScreen');
    elements.topBar.classList.add('hidden');

    state.timeTaken = CONFIG.initialTime - state.timeRemaining;
    const mins = Math.floor(state.timeTaken / 60);
    const secs = state.timeTaken % 60;

    document.getElementById('finalScore').textContent = state.score;
    document.getElementById('finalTime').textContent =
        `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    const titleEl = document.querySelector('.victory-title');
    const iconEl = document.querySelector('.victory-icon');

    if (!success) {
        titleEl.textContent = 'TIME EXPIRED';
        titleEl.style.color = 'var(--error)';
        iconEl.textContent = '⏱️';
    } else {
        titleEl.textContent = 'ARENA COMPLETED';
        titleEl.style.color = 'var(--success)';
        iconEl.textContent = '🏆';
    }

    document.getElementById('scoreSubmitForm').classList.remove('hidden');
    loadLeaderboard();
}

// ============================================
// LEADERBOARD
// ============================================
async function loadLeaderboard() {
    try {
        const response = await fetch(`${CONFIG.apiBase}/leaderboard`);
        const entries = await response.json();
        renderLeaderboard(entries);
    } catch (err) {
        console.error('Leaderboard load error:', err);
    }
}

function renderLeaderboard(entries) {
    const container = document.getElementById('leaderboardList');
    if (!entries.length) {
        container.innerHTML = '<p style="color: rgba(255,255,255,0.5); text-align:center;">No scores yet. Be the first!</p>';
        return;
    }
    container.innerHTML = entries.slice(0, 10).map((entry, i) => {
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
        const mins = Math.floor(entry.time / 60);
        const secs = entry.time % 60;
        const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        return `<div class="leaderboard-entry">
            <span class="lb-rank">${medal}</span>
            <span class="lb-name">${entry.name}</span>
            <span class="lb-score">${entry.score} pts</span>
            <span class="lb-time">${timeStr}</span>
        </div>`;
    }).join('');
}

async function submitScore() {
    const nameInput = document.getElementById('playerNameInput');
    const name = nameInput.value.trim();
    if (!name) { nameInput.focus(); return; }

    try {
        const response = await fetch(`${CONFIG.apiBase}/leaderboard`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, score: state.score, time: state.timeTaken })
        });
        const result = await response.json();
        if (result.success) {
            document.getElementById('scoreSubmitForm').innerHTML =
                `<p style="color: var(--success); font-family: 'Orbitron', sans-serif;">SCORE SUBMITTED — RANK #${result.rank}</p>`;
            loadLeaderboard();
        }
    } catch (err) {
        console.error('Score submit error:', err);
    }
}

function restartGame() {
    state.timeRemaining = CONFIG.initialTime;
    state.score = 0;
    state.currentLevel = 1;
    state.timerPaused = false;
    state.hintUsed = false;

    elements.topBar.classList.add('hidden');
    elements.countdownTimer.style.color = '';
    document.querySelector('.door-system').classList.remove('door-opening');
    showScreen('doorScreen');
}

// ============================================
// UTILITIES
// ============================================
function showFeedback(msg, type) {
    elements.feedback.textContent = msg;
    elements.feedback.className = `feedback ${type}`;
}

function hideFeedback() {
    elements.feedback.className = 'feedback';
}

function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ============================================
// INITIALIZATION
// ============================================
function init() {
    cacheElements();
    setupEventListeners();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}