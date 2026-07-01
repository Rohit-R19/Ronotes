/**
 * ExportManager — Export day or week data as text file or PDF.
 *
 * Opens a modal to choose date range (day / week) and format (txt / pdf).
 * Text export downloads a formatted .txt file via Blob URL.
 * PDF export uses the browser's window.print() with a print-optimised stylesheet.
 */
class ExportManager {
    constructor(storage) {
        this.storage = storage;
        this.currentDate = storage.today();

        // Cache DOM elements
        this.exportBtn = document.getElementById('export-btn');
        this.modal = document.getElementById('export-modal');
        this.rangeSelect = document.getElementById('export-range-select');
        this.formatSelect = document.getElementById('export-format-select');
        this.confirmBtn = document.getElementById('export-confirm-btn');
        this.cancelBtn = document.getElementById('export-cancel-btn');

        this._bindEvents();
    }

    /* ── Public methods ──────────────────────────────── */

    /**
     * Set the current date context for export.
     */
    setCurrentDate(dateStr) {
        this.currentDate = dateStr;
    }

    /* ── Private: Event binding ──────────────────────── */

    _bindEvents() {
        this.exportBtn.addEventListener('click', () => {
            this.modal.classList.remove('hidden');
        });

        this.cancelBtn.addEventListener('click', () => {
            this.modal.classList.add('hidden');
        });

        this.confirmBtn.addEventListener('click', () => {
            this._doExport();
        });

        // Close modal on backdrop click
        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) {
                this.modal.classList.add('hidden');
            }
        });
    }

    /* ── Private: Export logic ───────────────────────── */

    _doExport() {
        const range = this.rangeSelect.value;   // 'day' or 'week'
        const format = this.formatSelect.value; // 'txt' or 'pdf'

        if (format === 'pdf') {
            this.modal.classList.add('hidden');
            window.print();
            return;
        }

        // Text export
        let content = '';
        let filename = '';

        if (range === 'day') {
            content = this._generateDayText(this.currentDate);
            filename = `ronotes_${this.currentDate}.txt`;
        } else {
            const weekDates = this._getWeekDates(this.currentDate);
            content = weekDates
                .map(d => this._generateDayText(d))
                .filter(t => t.length > 0)
                .join('\n\n' + '='.repeat(50) + '\n\n');
            filename = `ronotes_week_${weekDates[0]}.txt`;
        }

        this._downloadText(content, filename);
        this.modal.classList.add('hidden');
    }

    /**
     * Generate formatted text for a single day.
     */
    _generateDayText(dateStr) {
        const dayData = this.storage.getDayData(dateStr);
        if (!dayData) return '';

        const dateObj = this.storage.parseDate(dateStr);
        const dateFormatted = dateObj.toLocaleDateString(undefined, {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
        });

        const lines = [];
        lines.push(`Ronotes — ${dateFormatted}`);
        lines.push('='.repeat(40));
        lines.push('');

        // Intention
        lines.push(`INTENTION: ${dayData.intention || 'None set'}`);
        lines.push('');

        // Tasks
        const total = dayData.tasks.length;
        const done = dayData.tasks.filter(t => t.completed).length;
        lines.push(`TASKS (${done}/${total}):`);
        if (total === 0) {
            lines.push('  (No tasks)');
        } else {
            dayData.tasks.forEach(task => {
                const check = task.completed ? '✓' : ' ';
                const pLabel = task.priority
                    ? ` (${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)})`
                    : '';
                lines.push(`  [${check}] ${task.title}${pLabel}`);
            });
        }
        lines.push('');

        // Notes
        lines.push('NOTES:');
        if (dayData.notes.length === 0) {
            lines.push('  (No notes)');
        } else {
            dayData.notes.forEach(note => {
                const time = new Date(note.timestamp).toLocaleTimeString(undefined, {
                    hour: 'numeric', minute: '2-digit', hour12: true
                });
                const pLabel = (note.priority && note.priority !== 'none')
                    ? ` [${note.priority.charAt(0).toUpperCase() + note.priority.slice(1)}]`
                    : '';
                lines.push('  ---');
                lines.push(`  ${time}${pLabel}`);
                lines.push(`  ${this._stripHtml(note.content)}`);
            });
            lines.push('  ---');
        }
        lines.push('');

        // Pomodoros
        const poms = dayData.pomodoros || 0;
        lines.push(`POMODOROS: ${poms}`);

        return lines.join('\n');
    }

    /* ── Private: Helpers ────────────────────────────── */

    /**
     * Strip HTML tags, returning plain text.
     */
    _stripHtml(html) {
        const tmp = document.createElement('div');
        tmp.innerHTML = html;
        return tmp.innerText || tmp.textContent || '';
    }

    /**
     * Get the Monday–Sunday date strings for the week containing dateStr.
     */
    _getWeekDates(dateStr) {
        const d = this.storage.parseDate(dateStr);
        let dow = d.getDay(); // 0=Sun..6=Sat
        dow = dow === 0 ? 6 : dow - 1; // shift so 0=Mon..6=Sun

        const monday = new Date(d);
        monday.setDate(d.getDate() - dow);

        const dates = [];
        for (let i = 0; i < 7; i++) {
            const day = new Date(monday);
            day.setDate(monday.getDate() + i);
            dates.push(this.storage.formatDate(day));
        }
        return dates;
    }

    /**
     * Download a string as a text file.
     */
    _downloadText(content, filename) {
        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }
}
