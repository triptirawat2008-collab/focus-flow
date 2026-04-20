// ── Config ──
const MODES = {
  focus: { label: 'Focus Time',  minutes: 25 },
  short: { label: 'Short Break', minutes: 5  },
  long:  { label: 'Long Break',  minutes: 15 },
};

// ── State ──
let currentMode  = 'focus';
let totalSeconds = MODES.focus.minutes * 60;
let remaining    = totalSeconds;
let running      = false;
let interval     = null;
let sessions     = parseInt(localStorage.getItem('ff_sessions')  || '0');
let focusMins    = parseInt(localStorage.getItem('ff_focusMins') || '0');
let tasks        = JSON.parse(localStorage.getItem('ff_tasks')   || '[]');
let isDark       = localStorage.getItem('ff_theme') !== 'light';

// ── DOM ──
const timerDisplay  = document.getElementById('timerDisplay');
const timerLabel    = document.getElementById('timerLabel');
const ringProgress  = document.getElementById('ringProgress');
const startBtn      = document.getElementById('startBtn');
const resetBtn      = document.getElementById('resetBtn');
const skipBtn       = document.getElementById('skipBtn');
const sessionsCount = document.getElementById('sessionsCount');
const focusTimeEl   = document.getElementById('focusTime');
const taskInput     = document.getElementById('taskInput');
const addTaskBtn    = document.getElementById('addTaskBtn');
const taskList      = document.getElementById('taskList');
const emptyTasks    = document.getElementById('emptyTasks');
const notesArea     = document.getElementById('notesArea');
const themeBtn      = document.getElementById('themeBtn');
const flash         = document.getElementById('flash');
const modeTabs      = document.querySelectorAll('.mode-tab');

// ── Ring math ──
const CIRCUMFERENCE = 2 * Math.PI * 96; // r=96
ringProgress.style.strokeDasharray  = CIRCUMFERENCE;
ringProgress.style.strokeDashoffset = 0;

function setRing(ratio) {
  ringProgress.style.strokeDashoffset = CIRCUMFERENCE * (1 - ratio);
}

// ── Timer display ──
function formatTime(s) {
  const m   = Math.floor(s / 60).toString().padStart(2, '0');
  const sec = (s % 60).toString().padStart(2, '0');
  return `${m}:${sec}`;
}

function updateDisplay() {
  timerDisplay.textContent = formatTime(remaining);
  setRing(remaining / totalSeconds);
}

// ── Mode switch ──
function setMode(mode) {
  if (running) stopTimer();
  currentMode  = mode;
  totalSeconds = MODES[mode].minutes * 60;
  remaining    = totalSeconds;
  timerLabel.textContent = MODES[mode].label;
  document.body.classList.toggle('break-mode', mode !== 'focus');
  modeTabs.forEach(t => t.classList.toggle('active', t.dataset.mode === mode));
  startBtn.textContent = 'Start';
  running = false;
  updateDisplay();
}

modeTabs.forEach(tab => tab.addEventListener('click', () => setMode(tab.dataset.mode)));

// ── Timer logic ──
function startTimer() {
  running = true;
  startBtn.textContent = 'Pause';
  interval = setInterval(() => {
    remaining--;
    updateDisplay();
    if (remaining <= 0) {
      clearInterval(interval);
      running = false;
      onTimerEnd();
    }
  }, 1000);
}

function stopTimer() {
  clearInterval(interval);
  running = false;
  startBtn.textContent = 'Resume';
}

function resetTimer() {
  stopTimer();
  remaining = totalSeconds;
  startBtn.textContent = 'Start';
  updateDisplay();
}

function onTimerEnd() {
  triggerFlash();
  playBeep();
  if (currentMode === 'focus') {
    sessions++;
    focusMins += MODES.focus.minutes;
    localStorage.setItem('ff_sessions',  sessions);
    localStorage.setItem('ff_focusMins', focusMins);
    updateStats();
    setTimeout(() => setMode('short'), 800);
  } else {
    setTimeout(() => setMode('focus'), 800);
  }
}

startBtn.addEventListener('click', () => { if (running) stopTimer(); else startTimer(); });
resetBtn.addEventListener('click', resetTimer);
skipBtn.addEventListener('click',  () => { stopTimer(); onTimerEnd(); });

// ── Stats ──
function updateStats() {
  sessionsCount.textContent = sessions;
  const h = Math.floor(focusMins / 60);
  const m = focusMins % 60;
  focusTimeEl.textContent = h > 0 ? `${h}h ${m}m` : `${m}m`;
}
updateStats();

// ── Flash ──
function triggerFlash() {
  flash.classList.remove('show');
  void flash.offsetWidth;
  flash.classList.add('show');
}

// ── Beep (Web Audio) ──
function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.15, 0.3].forEach((delay, i) => {
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.value = i === 2 ? 880 : 660;
      gain.gain.setValueAtTime(0.25, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.4);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime  + delay + 0.4);
    });
  } catch(e) {}
}

// ── Tasks ──
function saveTasks() { localStorage.setItem('ff_tasks', JSON.stringify(tasks)); }

function renderTasks() {
  taskList.querySelectorAll('.task-item').forEach(i => i.remove());
  emptyTasks.style.display = tasks.length ? 'none' : 'block';
  tasks.forEach((task, idx) => {
    const item  = document.createElement('div');
    item.className = 'task-item' + (task.done ? ' done' : '');

    const check = document.createElement('div');
    check.className = 'task-check' + (task.done ? ' checked' : '');
    check.textContent = task.done ? '✓' : '';
    check.addEventListener('click', () => toggleTask(idx));

    const text = document.createElement('span');
    text.className   = 'task-text';
    text.textContent = task.text;
    text.addEventListener('click', () => toggleTask(idx));

    const del = document.createElement('button');
    del.className   = 'task-del';
    del.textContent = '✕';
    del.title       = 'Delete';
    del.addEventListener('click', () => deleteTask(idx));

    item.append(check, text, del);
    taskList.appendChild(item);
  });
}

function addTask() {
  const text = taskInput.value.trim();
  if (!text) return;
  tasks.unshift({ text, done: false });
  saveTasks();
  renderTasks();
  taskInput.value = '';
  taskInput.focus();
}

function toggleTask(idx) {
  tasks[idx].done = !tasks[idx].done;
  saveTasks();
  renderTasks();
}

function deleteTask(idx) {
  tasks.splice(idx, 1);
  saveTasks();
  renderTasks();
}

addTaskBtn.addEventListener('click', addTask);
taskInput.addEventListener('keydown', e => { if (e.key === 'Enter') addTask(); });
renderTasks();

// ── Notes ──
notesArea.value = localStorage.getItem('ff_notes') || '';
notesArea.addEventListener('input', () => localStorage.setItem('ff_notes', notesArea.value));

// ── Theme ──
function applyTheme() {
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  themeBtn.textContent = isDark ? '🌙' : '☀️';
  localStorage.setItem('ff_theme', isDark ? 'dark' : 'light');
}
themeBtn.addEventListener('click', () => { isDark = !isDark; applyTheme(); });
applyTheme();

// ── Init ──
updateDisplay();
