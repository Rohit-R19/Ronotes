/**
 * FocusTimer — Pomodoro timer with circular SVG progress ring.
 *
 * 25-minute work sessions alternate with 5-minute breaks.
 * Completed work sessions are tracked and saved to the day's data.
 * A pleasant chime plays when a session ends.
 */
class FocusTimer {
    constructor(storage) {
        this.storage = storage;
        this.currentDate = storage.today();

        // Timer state
        const settings = storage.getSettings();
        this.workDuration = settings.pomodoroWork * 60;   // seconds
        this.breakDuration = settings.pomodoroBreak * 60;  // seconds
        this.isBreak = false;
        this.totalSeconds = this.workDuration;
        this.remainingSeconds = this.totalSeconds;
        this.intervalId = null;
        this.isRunning = false;
        this.completedSessions = 0;

        // SVG constants
        this.CIRCUMFERENCE = 326.73;

        // Cache DOM elements
        this.progressCircle = document.getElementById('timer-progress');
        this.timeDisplay = document.getElementById('timer-time');
        this.labelDisplay = document.getElementById('timer-label');
        this.startBtn = document.getElementById('timer-start-btn');
        this.pauseBtn = document.getElementById('timer-pause-btn');
        this.resumeBtn = document.getElementById('timer-resume-btn');
        this.resetBtn = document.getElementById('timer-reset-btn');
        this.sessionsDisplay = document.getElementById('timer-sessions');
        this.widget = document.getElementById('timer-widget');

        this._bindEvents();
        this._updateDisplay();
    }

    /* ── Public methods ──────────────────────────────── */

    /**
     * Return number of completed work sessions.
     */
    getCompletedSessions() {
        return this.completedSessions;
    }

    /**
     * Set the current date context for saving pomodoro count.
     */
    setCurrentDate(dateStr) {
        this.currentDate = dateStr;

        // Load existing pomodoro count for this date
        const dayData = this.storage.getDayData(dateStr);
        this.completedSessions = (dayData && dayData.pomodoros) ? dayData.pomodoros : 0;
        this.sessionsDisplay.textContent = this.completedSessions;
    }

    /* ── Private: Event binding ──────────────────────── */

    _bindEvents() {
        this.startBtn.addEventListener('click', () => this._start());
        this.pauseBtn.addEventListener('click', () => this._pause());
        this.resumeBtn.addEventListener('click', () => this._resume());
        this.resetBtn.addEventListener('click', () => this._reset());
    }

    /* ── Private: Timer controls ─────────────────────── */

    _start() {
        this.isRunning = true;
        this.widget.classList.add('timer-running');
        this.startBtn.classList.add('hidden');
        this.pauseBtn.classList.remove('hidden');
        this.resumeBtn.classList.add('hidden');
        this._tick(); // run one tick immediately so display updates
        this.intervalId = setInterval(() => this._tick(), 1000);
    }

    _pause() {
        this.isRunning = false;
        this.widget.classList.remove('timer-running');
        clearInterval(this.intervalId);
        this.intervalId = null;
        this.pauseBtn.classList.add('hidden');
        this.resumeBtn.classList.remove('hidden');
    }

    _resume() {
        this.isRunning = true;
        this.widget.classList.add('timer-running');
        this.resumeBtn.classList.add('hidden');
        this.pauseBtn.classList.remove('hidden');
        this.intervalId = setInterval(() => this._tick(), 1000);
    }

    _reset() {
        clearInterval(this.intervalId);
        this.intervalId = null;
        this.isRunning = false;
        this.isBreak = false;

        this.widget.classList.remove('timer-running');
        this.progressCircle.classList.remove('break');

        this.totalSeconds = this.workDuration;
        this.remainingSeconds = this.totalSeconds;

        // Show start, hide pause/resume
        this.startBtn.classList.remove('hidden');
        this.pauseBtn.classList.add('hidden');
        this.resumeBtn.classList.add('hidden');

        this.labelDisplay.textContent = 'Focus';
        this._updateDisplay();
    }

    /* ── Private: Tick & display ──────────────────────── */

    _tick() {
        if (this.remainingSeconds <= 0) {
            this._onComplete();
            return;
        }
        this.remainingSeconds--;
        this._updateDisplay();
    }

    _updateDisplay() {
        // Time text
        const mins = Math.floor(this.remainingSeconds / 60);
        const secs = this.remainingSeconds % 60;
        this.timeDisplay.textContent =
            `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

        // SVG progress: dashoffset goes from CIRCUMFERENCE (empty) to 0 (full)
        const elapsed = this.totalSeconds - this.remainingSeconds;
        const progress = this.totalSeconds > 0 ? elapsed / this.totalSeconds : 0;
        const offset = this.CIRCUMFERENCE * (1 - progress);
        this.progressCircle.setAttribute('stroke-dashoffset', offset);
    }

    /* ── Private: Session completion ─────────────────── */

    _onComplete() {
        clearInterval(this.intervalId);
        this.intervalId = null;
        this.isRunning = false;
        this.widget.classList.remove('timer-running');

        // Play chime
        this._playChime();

        if (!this.isBreak) {
            // Work session completed
            this.completedSessions++;
            this.sessionsDisplay.textContent = this.completedSessions;
            this._savePomodoros();

            // Switch to break
            this.isBreak = true;
            this.totalSeconds = this.breakDuration;
            this.remainingSeconds = this.breakDuration;
            this.labelDisplay.textContent = 'Break';
            this.progressCircle.classList.add('break');
        } else {
            // Break completed — switch back to work
            this.isBreak = false;
            this.totalSeconds = this.workDuration;
            this.remainingSeconds = this.workDuration;
            this.labelDisplay.textContent = 'Focus';
            this.progressCircle.classList.remove('break');
        }

        this._updateDisplay();

        // Auto-start the next session
        this._start();
    }

    /**
     * Save the current pomodoro count to day data.
     */
    _savePomodoros() {
        const dayData = this.storage.initializeDay(this.currentDate);
        dayData.pomodoros = this.completedSessions;
        this.storage.saveDayData(this.currentDate, dayData);
    }

    /**
     * Play a pleasant two-tone chime using the Web Audio API.
     * Pattern: 880 Hz for 150 ms, 100 ms silence, 880 Hz for 150 ms.
     */
    _playChime() {
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();

            const playTone = (startTime, duration) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.value = 880;
                gain.gain.setValueAtTime(0.3, startTime);
                gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(startTime);
                osc.stop(startTime + duration);
            };

            const now = ctx.currentTime;
            playTone(now, 0.15);          // First tone: 150 ms
            playTone(now + 0.25, 0.15);   // Second tone after 100 ms gap

            // Close context after chime finishes
            setTimeout(() => ctx.close(), 1000);
        } catch (e) {
            // Web Audio not available — silently ignore
        }
    }
}
