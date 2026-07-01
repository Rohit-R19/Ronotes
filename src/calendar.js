/**
 * CalendarManager — Renders a month-grid calendar in the sidebar.
 *
 * Displays days in a Mon–Sun grid, highlights today, shows which days have
 * stored data, and lets the user select any day to load it in the main panel.
 */
class CalendarManager {
    constructor(storage, { onDaySelected }) {
        this.storage = storage;
        this.onDaySelected = onDaySelected;

        // Currently selected date string (YYYY-MM-DD)
        this.selectedDate = storage.today();

        // The month we are currently viewing (year + month index)
        const now = new Date();
        this.viewYear = now.getFullYear();
        this.viewMonth = now.getMonth(); // 0-indexed

        // Cache DOM elements
        this.grid = document.getElementById('calendar-grid');
        this.monthYearLabel = document.getElementById('cal-month-year');
        this.prevBtn = document.getElementById('cal-prev-btn');
        this.nextBtn = document.getElementById('cal-next-btn');
        this.todayBtn = document.getElementById('cal-today-btn');
        this.summaryTasks = document.getElementById('summary-tasks');
        this.summaryNotes = document.getElementById('summary-notes');
        this.summaryPomodoros = document.getElementById('summary-pomodoros');

        this._bindEvents();
        this._render();
    }

    /* ── Public methods ──────────────────────────────── */

    /**
     * Navigate to the month containing `dateStr` and highlight that day.
     */
    selectDate(dateStr) {
        this.selectedDate = dateStr;
        const d = this.storage.parseDate(dateStr);
        this.viewYear = d.getFullYear();
        this.viewMonth = d.getMonth();
        this._render();
    }

    /**
     * Refresh the .has-data markers on every visible day cell.
     */
    updateDayIndicators() {
        const cells = this.grid.querySelectorAll('.cal-day');
        cells.forEach(cell => {
            const dateStr = cell.dataset.date;
            if (!dateStr) return;
            cell.classList.toggle('has-data', this.storage.hasDayData(dateStr));
        });
    }

    /**
     * Update the sidebar summary card with data from the given day.
     */
    updateSummary(dayData) {
        if (!dayData) {
            this.summaryTasks.textContent = '0 / 0 tasks';
            this.summaryNotes.textContent = '0 notes';
            this.summaryPomodoros.textContent = '0 pomodoros';
            return;
        }

        const total = dayData.tasks.length;
        const done = dayData.tasks.filter(t => t.completed).length;
        this.summaryTasks.textContent = `${done} / ${total} tasks`;
        this.summaryNotes.textContent = `${dayData.notes.length} note${dayData.notes.length !== 1 ? 's' : ''}`;
        const poms = dayData.pomodoros || 0;
        this.summaryPomodoros.textContent = `${poms} pomodoro${poms !== 1 ? 's' : ''}`;
    }

    /* ── Private: Event binding ──────────────────────── */

    _bindEvents() {
        this.prevBtn.addEventListener('click', () => {
            this.viewMonth--;
            if (this.viewMonth < 0) { this.viewMonth = 11; this.viewYear--; }
            this._render();
        });

        this.nextBtn.addEventListener('click', () => {
            this.viewMonth++;
            if (this.viewMonth > 11) { this.viewMonth = 0; this.viewYear++; }
            this._render();
        });

        this.todayBtn.addEventListener('click', () => {
            const todayStr = this.storage.today();
            this.selectedDate = todayStr;
            const now = new Date();
            this.viewYear = now.getFullYear();
            this.viewMonth = now.getMonth();
            this._render();
            this.onDaySelected(todayStr);
        });

        // Delegate click events on the grid
        this.grid.addEventListener('click', (e) => {
            const cell = e.target.closest('.cal-day');
            if (!cell || !cell.dataset.date) return;
            this.selectedDate = cell.dataset.date;
            this._render();
            this.onDaySelected(cell.dataset.date);
        });
    }

    /* ── Private: Rendering ──────────────────────────── */

    _render() {
        // Month / year label
        const monthNames = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];
        this.monthYearLabel.textContent = `${monthNames[this.viewMonth]} ${this.viewYear}`;

        // Build the 6×7 grid of dates (always show 42 cells for consistency)
        const firstDay = new Date(this.viewYear, this.viewMonth, 1);
        const lastDay = new Date(this.viewYear, this.viewMonth + 1, 0);

        // Day of week for the 1st: JS Sunday=0 → shift so Monday=0
        let startDow = firstDay.getDay(); // 0=Sun..6=Sat
        startDow = startDow === 0 ? 6 : startDow - 1; // 0=Mon..6=Sun

        const todayStr = this.storage.today();

        this.grid.innerHTML = '';

        // Total cells: enough rows to cover the month
        const totalCells = Math.ceil((startDow + lastDay.getDate()) / 7) * 7;

        for (let i = 0; i < totalCells; i++) {
            const dayOffset = i - startDow; // 0 for the 1st of the month
            const cellDate = new Date(this.viewYear, this.viewMonth, 1 + dayOffset);
            const dateStr = this.storage.formatDate(cellDate);

            const cell = document.createElement('div');
            cell.className = 'cal-day';
            cell.dataset.date = dateStr;
            cell.textContent = cellDate.getDate();

            // Day belongs to a different month
            if (cellDate.getMonth() !== this.viewMonth) {
                cell.classList.add('other-month');
            }

            // Today highlight
            if (dateStr === todayStr) {
                cell.classList.add('today');
            }

            // Selected highlight
            if (dateStr === this.selectedDate) {
                cell.classList.add('selected');
            }

            // Has stored data
            if (this.storage.hasDayData(dateStr)) {
                cell.classList.add('has-data');
            }

            this.grid.appendChild(cell);
        }
    }
}
