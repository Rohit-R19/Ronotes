/**
 * app.js — Ronotes main application controller.
 *
 * Bootstraps all components, manages mode switching (Productivity ↔ Course Notes),
 * wires cross-component callbacks, manages date navigation, and provides
 * utility helpers (toast, midnight refresh).
 */
document.addEventListener('DOMContentLoaded', () => {
    /* ── Instantiate core storage ─────────────────────── */
    const storage = new StorageManager();

    /* ── State ────────────────────────────────────────── */
    let currentDate = storage.today();
    let currentMode = 'productivity'; // 'productivity' | 'notes'

    /* ── DOM references ───────────────────────────────── */
    const viewingDateText = document.getElementById('viewing-date-text');
    const jumpTodayBtn = document.getElementById('jump-today-btn');
    const toastEl = document.getElementById('toast');
    const toastMsg = document.getElementById('toast-message');

    // Mode toggle
    const modeProductivityBtn = document.getElementById('mode-productivity-btn');
    const modeNotesBtn = document.getElementById('mode-notes-btn');
    const modeIndicator = document.getElementById('mode-toggle-indicator');

    // Panel containers
    const productivitySidebar = document.getElementById('productivity-sidebar');
    const notesSidebar = document.getElementById('notes-sidebar');
    const mainPanel = document.getElementById('main-panel');
    const cnMainPanel = document.getElementById('cn-main-panel');

    /* ── Toast helper ─────────────────────────────────── */
    let toastTimeout = null;

    function showToast(message, type = 'success') {
        toastMsg.textContent = message;
        toastEl.className = 'toast ' + type; // removes 'hidden', sets type
        clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => {
            toastEl.classList.add('hidden');
        }, 3000);
    }

    /* ── Refresh summary helper ───────────────────────── */
    function refreshSummary() {
        const dayData = storage.getDayData(currentDate);
        calendar.updateSummary(dayData);
        calendar.updateDayIndicators();
    }

    /* ── Instantiate components ───────────────────────── */
    const calendar = new CalendarManager(storage, {
        onDaySelected: (dateStr) => loadDate(dateStr)
    });

    const intention = new IntentionManager(storage, {
        onIntentionSaved: () => {
            refreshSummary();
            showToast('Goal saved!');
        }
    });

    const timer = new FocusTimer(storage);

    const tasks = new TasksManager(storage, {
        onTasksChanged: () => {
            refreshSummary();
        }
    });

    const notes = new NotesManager(storage, {
        onNotesChanged: () => {
            refreshSummary();
            showToast('Note saved!');
        }
    });

    const exportManager = new ExportManager(storage);

    const courseNotes = new CourseNotesManager(storage, {
        onShowToast: (msg, type) => showToast(msg, type)
    });

    /* ── Mode switching ──────────────────────────────── */

    function switchMode(mode) {
        currentMode = mode;

        if (mode === 'productivity') {
            // Show productivity, hide notes
            productivitySidebar.classList.remove('hidden');
            notesSidebar.classList.add('hidden');
            mainPanel.classList.remove('hidden');
            cnMainPanel.classList.add('hidden');

            // Toggle button states
            modeProductivityBtn.classList.add('active');
            modeNotesBtn.classList.remove('active');
            modeIndicator.style.transform = 'translateX(0)';
        } else {
            // Show notes, hide productivity
            productivitySidebar.classList.add('hidden');
            notesSidebar.classList.remove('hidden');
            mainPanel.classList.add('hidden');
            cnMainPanel.classList.remove('hidden');

            // Toggle button states
            modeNotesBtn.classList.add('active');
            modeProductivityBtn.classList.remove('active');
            modeIndicator.style.transform = 'translateX(100%)';

            // Activate course notes
            courseNotes.activate();
        }
    }

    modeProductivityBtn.addEventListener('click', () => switchMode('productivity'));
    modeNotesBtn.addEventListener('click', () => switchMode('notes'));

    /* ── Date navigation ──────────────────────────────── */

    /**
     * Load a specific date: initialise its data, update all components,
     * and refresh the header.
     */
    function loadDate(dateStr) {
        currentDate = dateStr;

        // Initialise the day (creates if not exists, seeds recurring tasks)
        storage.initializeDay(dateStr);

        // Update header
        const dateObj = storage.parseDate(dateStr);
        viewingDateText.textContent = dateObj.toLocaleDateString(undefined, {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });

        // Show / hide "Back to Today" button
        const todayStr = storage.today();
        if (dateStr === todayStr) {
            jumpTodayBtn.classList.add('hidden');
        } else {
            jumpTodayBtn.classList.remove('hidden');
        }

        // Tell each component to load this date
        calendar.selectDate(dateStr);
        intention.loadIntention(dateStr);
        timer.setCurrentDate(dateStr);
        tasks.loadDay(dateStr);
        notes.loadDay(dateStr);
        exportManager.setCurrentDate(dateStr);

        // Update sidebar summary
        refreshSummary();
    }

    /* ── Jump to Today button ─────────────────────────── */
    jumpTodayBtn.addEventListener('click', () => {
        loadDate(storage.today());
    });

    /* ── Keyboard shortcuts ───────────────────────────── */
    document.addEventListener('keydown', (e) => {
        // Ctrl/Cmd + N — focus the note editor (productivity mode)
        if ((e.ctrlKey || e.metaKey) && e.key === 'n' && currentMode === 'productivity') {
            e.preventDefault();
            const editor = document.getElementById('note-editor');
            editor.focus();
        }
    });

    /* ── Midnight auto-refresh ────────────────────────── */
    function scheduleNightRefresh() {
        const now = new Date();
        const midnight = new Date(now);
        midnight.setHours(24, 0, 0, 0); // next midnight
        const msUntilMidnight = midnight - now;

        setTimeout(() => {
            // If user is still on "today", refresh to the new day
            if (currentDate === storage.today()) {
                loadDate(storage.today());
            }
            // Re-schedule for the next midnight
            scheduleNightRefresh();
        }, msUntilMidnight);
    }

    /* ── Bootstrap ────────────────────────────────────── */

    // Load today
    loadDate(storage.today());

    // Check if we should show the intention prompt (first visit today)
    intention.checkAndPrompt(storage.today());

    // Schedule midnight refresh
    scheduleNightRefresh();

    // Close modals on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.querySelectorAll('.modal-overlay').forEach(modal => {
                modal.classList.add('hidden');
            });
        }
    });

    // Close modals when clicking overlay backdrop
    document.querySelectorAll('.modal-overlay').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.add('hidden');
            }
        });
    });
});
