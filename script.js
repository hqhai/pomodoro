const WORK_TIME = 25 * 60;
const SHORT_BREAK_TIME = 5 * 60;
const LONG_BREAK_TIME = 10 * 60;
const CYCLES_BEFORE_LONG_BREAK = 5;

const CIRCLE_RADIUS = 100;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;

let timerInterval;
let timeLeft = WORK_TIME;
let totalTime = WORK_TIME;
let currentMode = 'work';
let timerState = 'stopped';
let cycleCount = 0;

// DOM Elements
const timeDisplay = document.getElementById('time');
const modeText = document.getElementById('mode-text');
const startBtn = document.getElementById('start-btn');
const pauseBtn = document.getElementById('pause-btn');
const stopBtn = document.getElementById('stop-btn');
const statusIcon = document.getElementById('status-icon');
const progressCircle = document.querySelector('.progress-ring__circle');
const cycleCountDisplay = document.getElementById('cycle-count');
const detachBtn = document.getElementById('detach-btn');
const body = document.body;

// Header Controls
const btnZoomIn = document.getElementById('btn-zoom-in');
const btnZoomOut = document.getElementById('btn-zoom-out');
const btnExit = document.getElementById('btn-exit');
const iconTrigger = document.getElementById('icon-trigger');

// Bubble Mode State
let isBubbleMode = false;

// Initialize
function init() {
    progressCircle.style.strokeDasharray = `${CIRCLE_CIRCUMFERENCE} ${CIRCLE_CIRCUMFERENCE}`;
    progressCircle.style.strokeDashoffset = 0;

    // Load state from storage
    chrome.storage.local.get(['timeLeft', 'totalTime', 'currentMode', 'timerState', 'cycleCount', 'lastUpdated'], (result) => {
        if (result.lastUpdated) {
            // Calculate elapsed time if timer was running
            const now = Date.now();
            const elapsed = Math.floor((now - result.lastUpdated) / 1000);

            timeLeft = result.timeLeft;
            totalTime = result.totalTime;
            currentMode = result.currentMode;
            timerState = result.timerState;
            cycleCount = result.cycleCount || 0;

            if (timerState === 'running') {
                timeLeft -= elapsed;
                if (timeLeft <= 0) {
                    timeLeft = 0;
                    timerState = 'stopped';
                    completeCycle(); // Or just reset
                } else {
                    startTimer(); // Resume
                }
            }
        }

        updateDisplay();
        updateStateVisuals();
        updateButtons();
        cycleCountDisplay.textContent = cycleCount;

        // Check if we are in widget mode (query param)
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('mode') === 'widget') {
            body.classList.add('widget-mode');
            if (detachBtn) detachBtn.style.display = 'none'; // Hide detach button in widget

            // Restore bubble mode state for widget
            restoreBubbleModeState();
        }
    });
}

// Save state
function saveState() {
    chrome.storage.local.set({
        timeLeft,
        totalTime,
        currentMode,
        timerState,
        cycleCount,
        lastUpdated: Date.now()
    });
}

// Timer Logic
function startTimer() {
    if (timerInterval) clearInterval(timerInterval);
    timerState = 'running';
    updateStateVisuals();
    updateButtons();
    saveState();

    timerInterval = setInterval(() => {
        timeLeft--;
        updateDisplay();
        setProgress(timeLeft);
        saveState(); // Save every second for sync

        if (timeLeft <= 0) {
            clearInterval(timerInterval);
            completeCycle();
        }
    }, 1000);
}

function pauseTimer() {
    if (timerState !== 'running') return;

    clearInterval(timerInterval);
    timerState = 'paused';
    updateStateVisuals();
    updateButtons();
    saveState();
}

function stopTimer() {
    clearInterval(timerInterval);
    timerState = 'stopped';
    resetTimer();
    updateStateVisuals();
    updateButtons();
    setProgress(totalTime);
    saveState();
}

function resetTimer() {
    if (currentMode === 'work') {
        timeLeft = WORK_TIME;
        totalTime = WORK_TIME;
    } else if (currentMode === 'shortBreak') {
        timeLeft = SHORT_BREAK_TIME;
        totalTime = SHORT_BREAK_TIME;
    } else if (currentMode === 'longBreak') {
        timeLeft = LONG_BREAK_TIME;
        totalTime = LONG_BREAK_TIME;
    }
    updateDisplay();
}

function completeCycle() {
    // Notification
    chrome.notifications.create({
        type: 'basic',
        iconUrl: 'Fire.gif',
        title: 'Pomodoro Timer',
        message: 'Timer Finished!'
    });

    if (currentMode === 'work') {
        cycleCount++;
        cycleCountDisplay.textContent = cycleCount;

        if (cycleCount % CYCLES_BEFORE_LONG_BREAK === 0) {
            switchMode('longBreak');
        } else {
            switchMode('shortBreak');
        }
    } else {
        switchMode('work');
    }

    timerState = 'stopped';
    updateButtons();
    updateStateVisuals();
    saveState();
}

function switchMode(mode) {
    currentMode = mode;
    if (mode === 'work') {
        timeLeft = WORK_TIME;
        totalTime = WORK_TIME;
        modeText.textContent = 'POMODORO';
    } else if (mode === 'shortBreak') {
        timeLeft = SHORT_BREAK_TIME;
        totalTime = SHORT_BREAK_TIME;
        modeText.textContent = 'SHORT BREAK';
    } else if (mode === 'longBreak') {
        timeLeft = LONG_BREAK_TIME;
        totalTime = LONG_BREAK_TIME;
        modeText.textContent = 'LONG BREAK';
    }
    updateDisplay();
    setProgress(totalTime);
}

// UI Updates
function updateDisplay() {
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;
    timeDisplay.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

function setProgress(time) {
    const offset = CIRCLE_CIRCUMFERENCE - (time / totalTime) * CIRCLE_CIRCUMFERENCE;
    progressCircle.style.strokeDashoffset = offset;
}

function updateStateVisuals() {
    if (timerState === 'running') {
        statusIcon.src = 'Fire.gif';
        statusIcon.classList.add('fire');
        statusIcon.classList.remove('ice');
        body.classList.remove('paused-state');
    } else {
        statusIcon.src = 'freeze.webp';
        statusIcon.classList.add('ice');
        statusIcon.classList.remove('fire');
        body.classList.add('paused-state');
    }
}

function updateButtons() {
    if (timerState === 'running') {
        startBtn.disabled = true;
        pauseBtn.disabled = false;
        stopBtn.disabled = false;
    } else if (timerState === 'paused') {
        startBtn.disabled = false;
        pauseBtn.disabled = true;
        stopBtn.disabled = false;
    } else if (timerState === 'stopped') {
        startBtn.disabled = false;
        pauseBtn.disabled = true;
        stopBtn.disabled = true;
    }
}

// Bubble Mode Logic
const BUBBLE_SIZE = 140;
const FULL_WIDTH = 320;
const FULL_HEIGHT = 520;

function toggleBubbleMode() {
    isBubbleMode = !isBubbleMode;

    chrome.windows.getCurrent((win) => {
        if (isBubbleMode) {
            // Switch to Bubble Mode (Floating bubble)
            document.body.classList.add('bubble-mode');

            chrome.windows.update(win.id, {
                width: BUBBLE_SIZE,
                height: BUBBLE_SIZE,
                focused: true
            });
        } else {
            // Restore Full Mode
            document.body.classList.remove('bubble-mode');
            chrome.windows.update(win.id, {
                width: FULL_WIDTH,
                height: FULL_HEIGHT
            });
        }
    });

    // Save bubble mode state
    chrome.storage.local.set({ isBubbleMode });
}

// Restore bubble mode state on init
function restoreBubbleModeState() {
    chrome.storage.local.get(['isBubbleMode'], (result) => {
        if (result.isBubbleMode) {
            isBubbleMode = true;
            document.body.classList.add('bubble-mode');
        }
    });
}

// Header Controls Logic
if (btnZoomIn) {
    btnZoomIn.addEventListener('click', () => {
        if (isBubbleMode) {
            toggleBubbleMode(); // Restore if in bubble mode
        } else {
            chrome.windows.getCurrent((win) => {
                chrome.windows.update(win.id, {
                    width: Math.min(win.width + 50, screen.availWidth),
                    height: Math.min(win.height + 80, screen.availHeight)
                });
            });
        }
    });
}

if (btnZoomOut) {
    btnZoomOut.addEventListener('click', () => {
        // Use Zoom Out as "Minimize to Bubble"
        toggleBubbleMode();
    });
}

if (btnExit) {
    btnExit.addEventListener('click', () => {
        window.close();
    });
}

// Icon Click Action (Toggle Timer)
if (iconTrigger) {
    iconTrigger.addEventListener('click', () => {
        if (timerState === 'running') {
            pauseTimer();
        } else {
            startTimer();
        }
    });
}

// Double click to restore from Bubble Mode
document.body.addEventListener('dblclick', (e) => {
    if (isBubbleMode) {
        toggleBubbleMode();
    }
});

// Detach Button Logic
if (detachBtn) {
    detachBtn.addEventListener('click', () => {
        chrome.runtime.sendMessage({ action: 'openWidget' });
        window.close(); // Close popup
    });
}

// Event Listeners
startBtn.addEventListener('click', startTimer);
pauseBtn.addEventListener('click', pauseTimer);
stopBtn.addEventListener('click', stopTimer);

// Initial setup
init();
