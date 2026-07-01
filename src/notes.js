/**
 * NotesManager — Quick notes with rich-text formatting.
 *
 * Users can type notes in a contenteditable editor with bold/italic/underline/
 * bullet-list formatting. Notes are saved with a priority tag and displayed
 * as cards sorted newest-first.
 */
class NotesManager {
    constructor(storage, { onNotesChanged }) {
        this.storage = storage;
        this.onNotesChanged = onNotesChanged;

        this.currentDate = storage.today();

        // Priority label map
        this.PRIORITY_LABELS = { high: 'High', medium: 'Medium', low: 'Low', none: '' };

        // Cache DOM elements
        this.editor = document.getElementById('note-editor');
        this.prioritySelect = document.getElementById('note-priority-select');
        this.saveBtn = document.getElementById('note-save-btn');
        this.notesList = document.getElementById('notes-list');
        this.emptyMsg = document.getElementById('notes-empty-msg');

        // Toolbar buttons
        this.boldBtn = document.getElementById('note-bold-btn');
        this.italicBtn = document.getElementById('note-italic-btn');
        this.underlineBtn = document.getElementById('note-underline-btn');
        this.bulletBtn = document.getElementById('note-bullet-btn');

        this._bindEvents();
    }

    /* ── Public methods ──────────────────────────────── */

    /**
     * Load and render notes for the given date.
     */
    loadDay(dateStr) {
        this.currentDate = dateStr;
        this._renderNotes();
    }

    /* ── Private: Event binding ──────────────────────── */

    _bindEvents() {
        // Formatting toolbar
        this.boldBtn.addEventListener('click', (e) => {
            e.preventDefault();
            document.execCommand('bold');
            this._updateToolbarState();
            this.editor.focus();
        });

        this.italicBtn.addEventListener('click', (e) => {
            e.preventDefault();
            document.execCommand('italic');
            this._updateToolbarState();
            this.editor.focus();
        });

        this.underlineBtn.addEventListener('click', (e) => {
            e.preventDefault();
            document.execCommand('underline');
            this._updateToolbarState();
            this.editor.focus();
        });

        this.bulletBtn.addEventListener('click', (e) => {
            e.preventDefault();
            document.execCommand('insertUnorderedList');
            this._updateToolbarState();
            this.editor.focus();
        });

        // Update toolbar active state when selection changes
        document.addEventListener('selectionchange', () => {
            if (this.editor.contains(document.activeElement) ||
                document.activeElement === this.editor) {
                this._updateToolbarState();
            }
        });

        // Save button
        this.saveBtn.addEventListener('click', () => this._saveNote());

        // Delete notes — delegated
        this.notesList.addEventListener('click', (e) => {
            const btn = e.target.closest('.note-delete-btn');
            if (!btn) return;
            const card = btn.closest('.note-card');
            if (!card) return;
            this._deleteNote(card.dataset.id);
        });
    }

    /* ── Private: Toolbar state ──────────────────────── */

    _updateToolbarState() {
        this.boldBtn.classList.toggle('active', document.queryCommandState('bold'));
        this.italicBtn.classList.toggle('active', document.queryCommandState('italic'));
        this.underlineBtn.classList.toggle('active', document.queryCommandState('underline'));
        this.bulletBtn.classList.toggle('active', document.queryCommandState('insertUnorderedList'));
    }

    /* ── Private: Save note ──────────────────────────── */

    _saveNote() {
        // Don't save empty notes
        if (!this.editor.innerText.trim()) return;

        const dayData = this.storage.initializeDay(this.currentDate);
        const note = {
            id: this.storage._id(),
            content: this.editor.innerHTML,
            priority: this.prioritySelect.value,
            timestamp: new Date().toISOString()
        };

        dayData.notes.push(note);
        this.storage.saveDayData(this.currentDate, dayData);

        // Clear editor and reset priority
        this.editor.innerHTML = '';
        this.prioritySelect.value = 'none';

        this._renderNotes();
        this.onNotesChanged();
    }

    /* ── Private: Delete note ────────────────────────── */

    _deleteNote(noteId) {
        const dayData = this.storage.getDayData(this.currentDate);
        if (!dayData) return;

        dayData.notes = dayData.notes.filter(n => n.id !== noteId);
        this.storage.saveDayData(this.currentDate, dayData);

        this._renderNotes();
        this.onNotesChanged();
    }

    /* ── Private: Render notes list ──────────────────── */

    _renderNotes() {
        const dayData = this.storage.getDayData(this.currentDate);
        const notes = dayData ? dayData.notes : [];

        this.notesList.innerHTML = '';

        if (notes.length === 0) {
            this.emptyMsg.classList.remove('hidden');
            return;
        }

        this.emptyMsg.classList.add('hidden');

        // Sort newest first
        const sorted = [...notes].sort(
            (a, b) => new Date(b.timestamp) - new Date(a.timestamp)
        );

        sorted.forEach(note => {
            const card = document.createElement('div');
            card.className = `note-card priority-${note.priority}`;
            card.dataset.id = note.id;

            // Header
            const header = document.createElement('div');
            header.className = 'note-card-header';

            const timestamp = document.createElement('span');
            timestamp.className = 'note-timestamp';
            timestamp.textContent = this._formatTime(note.timestamp);

            header.appendChild(timestamp);

            // Priority badge (skip for 'none')
            if (note.priority && note.priority !== 'none') {
                const badge = document.createElement('span');
                badge.className = `priority-badge ${note.priority}`;
                badge.textContent = this.PRIORITY_LABELS[note.priority];
                header.appendChild(badge);
            }

            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'note-delete-btn';
            deleteBtn.textContent = '✕';
            header.appendChild(deleteBtn);

            // Content
            const content = document.createElement('div');
            content.className = 'note-card-content';
            content.innerHTML = note.content;

            card.appendChild(header);
            card.appendChild(content);
            this.notesList.appendChild(card);
        });
    }

    /* ── Private: Helpers ────────────────────────────── */

    /**
     * Format an ISO timestamp as '2:30 PM' style.
     */
    _formatTime(isoString) {
        const date = new Date(isoString);
        return date.toLocaleTimeString(undefined, {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
        });
    }
}
