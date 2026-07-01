/**
 * CourseNotesManager — Full course note-taking system.
 *
 * Manages the Course Notes mode: sidebar (course list, search) and
 * main panel (note editor, saved notes list). Notes are persistent
 * and organized by course, searchable by heading name.
 */
class CourseNotesManager {
    constructor(storage, { onShowToast }) {
        this.storage = storage;
        this.showToast = onShowToast;

        // State
        this.selectedCourseId = null;
        this.editingNoteId = null; // null = new note, string = editing existing
        this.notesFilterQuery = ''; // in-course notes search
        this.expandedNoteIds = new Set(); // which notes are showing their content

        // Sidebar DOM
        this.searchInput = document.getElementById('cn-search-input');
        this.searchClear = document.getElementById('cn-search-clear');
        this.searchResults = document.getElementById('cn-search-results');
        this.courseList = document.getElementById('cn-course-list');
        this.addCourseBtn = document.getElementById('cn-add-course-btn');
        this.statsCourses = document.getElementById('cn-stats-courses');
        this.statsNotes = document.getElementById('cn-stats-notes');

        // Add Course Modal
        this.addCourseModal = document.getElementById('cn-add-course-modal');
        this.addCourseInput = document.getElementById('cn-course-name-input');
        this.addCourseSaveBtn = document.getElementById('cn-add-course-save-btn');
        this.addCourseCancelBtn = document.getElementById('cn-add-course-cancel-btn');

        // Rename Course Modal
        this.renameCourseModal = document.getElementById('cn-rename-course-modal');
        this.renameInput = document.getElementById('cn-rename-input');
        this.renameSaveBtn = document.getElementById('cn-rename-save-btn');
        this.renameCancelBtn = document.getElementById('cn-rename-cancel-btn');

        // Main Panel DOM
        this.emptyState = document.getElementById('cn-empty-state');
        this.courseView = document.getElementById('cn-course-view');
        this.courseNameEl = document.getElementById('cn-course-name');
        this.renameCourseBtn = document.getElementById('cn-rename-course-btn');
        this.deleteCourseBtn = document.getElementById('cn-delete-course-btn');
        this.newNoteBtn = document.getElementById('cn-new-note-btn');

        // Note Editor
        this.editorSection = document.getElementById('cn-note-editor-section');
        this.editorTitle = document.getElementById('cn-editor-title');
        this.editorCloseBtn = document.getElementById('cn-editor-close-btn');
        this.headingInput = document.getElementById('cn-note-heading-input');
        this.bodyEditor = document.getElementById('cn-note-body-editor');
        this.editorCancelBtn = document.getElementById('cn-editor-cancel-btn');
        this.editorSaveBtn = document.getElementById('cn-editor-save-btn');

        // Toolbar
        this.cnBoldBtn = document.getElementById('cn-bold-btn');
        this.cnItalicBtn = document.getElementById('cn-italic-btn');
        this.cnUnderlineBtn = document.getElementById('cn-underline-btn');
        this.cnBulletBtn = document.getElementById('cn-bullet-btn');
        this.cnHeadingBtn = document.getElementById('cn-heading-btn');

        // Notes List
        this.notesList = document.getElementById('cn-notes-list');
        this.notesEmpty = document.getElementById('cn-notes-empty');

        // In-Course Notes Search
        this.notesSearchInput = document.getElementById('cn-notes-search-input');
        this.notesSearchClear = document.getElementById('cn-notes-search-clear');

        // Confirm modal (shared)
        this.confirmModal = document.getElementById('confirm-modal');
        this.confirmTitle = document.getElementById('confirm-modal-title');
        this.confirmMessage = document.getElementById('confirm-modal-message');
        this.confirmOkBtn = document.getElementById('confirm-ok-btn');
        this.confirmCancelBtn = document.getElementById('confirm-cancel-btn');

        // Pending confirm action
        this._confirmAction = null;

        this._bindEvents();
    }

    /* ── Public methods ──────────────────────────────── */

    /**
     * Refresh everything when switching to Course Notes mode.
     */
    activate() {
        this._renderCourseList();
        this._updateStats();

        if (this.selectedCourseId) {
            const course = this.storage.getCourseById(this.selectedCourseId);
            if (course) {
                this._selectCourse(this.selectedCourseId);
            } else {
                this.selectedCourseId = null;
                this._showEmptyState();
            }
        } else {
            this._showEmptyState();
        }
    }

    /* ── Private: Event binding ──────────────────────── */

    _bindEvents() {
        // ── Search ──
        this.searchInput.addEventListener('input', () => this._onSearch());
        this.searchClear.addEventListener('click', () => {
            this.searchInput.value = '';
            this.searchClear.classList.add('hidden');
            this.searchResults.classList.add('hidden');
        });

        // Search results — delegate click
        this.searchResults.addEventListener('click', (e) => {
            const item = e.target.closest('.cn-search-result-item');
            if (!item) return;
            const courseId = item.dataset.courseId;
            const noteId = item.dataset.noteId;
            this._selectCourse(courseId);
            this._scrollToNote(noteId);
            this.searchInput.value = '';
            this.searchClear.classList.add('hidden');
            this.searchResults.classList.add('hidden');
        });

        // ── Add Course ──
        this.addCourseBtn.addEventListener('click', () => {
            this.addCourseInput.value = '';
            this.addCourseModal.classList.remove('hidden');
            setTimeout(() => this.addCourseInput.focus(), 100);
        });

        this.addCourseSaveBtn.addEventListener('click', () => this._addCourse());
        this.addCourseCancelBtn.addEventListener('click', () => {
            this.addCourseModal.classList.add('hidden');
        });
        this.addCourseInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                this._addCourse();
            }
        });

        // ── Course List — delegate ──
        this.courseList.addEventListener('click', (e) => {
            const item = e.target.closest('.cn-course-item');
            if (!item) return;

            // Check if delete button was clicked
            if (e.target.closest('.cn-course-delete-btn')) {
                this._confirmDeleteCourse(item.dataset.id);
                return;
            }

            this._selectCourse(item.dataset.id);
        });

        // ── Rename Course ──
        this.renameCourseBtn.addEventListener('click', () => {
            if (!this.selectedCourseId) return;
            const course = this.storage.getCourseById(this.selectedCourseId);
            if (!course) return;
            this.renameInput.value = course.name;
            this.renameCourseModal.classList.remove('hidden');
            setTimeout(() => this.renameInput.focus(), 100);
        });

        this.renameSaveBtn.addEventListener('click', () => this._renameCourse());
        this.renameCancelBtn.addEventListener('click', () => {
            this.renameCourseModal.classList.add('hidden');
        });
        this.renameInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                this._renameCourse();
            }
        });

        // ── Delete Course (from header) ──
        this.deleteCourseBtn.addEventListener('click', () => {
            if (!this.selectedCourseId) return;
            this._confirmDeleteCourse(this.selectedCourseId);
        });

        // ── New Note ──
        this.newNoteBtn.addEventListener('click', () => this._openEditor(null));

        // ── Editor controls ──
        this.editorCloseBtn.addEventListener('click', () => this._closeEditor());
        this.editorCancelBtn.addEventListener('click', () => this._closeEditor());
        this.editorSaveBtn.addEventListener('click', () => this._saveNote());

        // ── Toolbar ──
        this.cnBoldBtn.addEventListener('click', (e) => {
            e.preventDefault();
            document.execCommand('bold');
            this._updateToolbar();
            this.bodyEditor.focus();
        });
        this.cnItalicBtn.addEventListener('click', (e) => {
            e.preventDefault();
            document.execCommand('italic');
            this._updateToolbar();
            this.bodyEditor.focus();
        });
        this.cnUnderlineBtn.addEventListener('click', (e) => {
            e.preventDefault();
            document.execCommand('underline');
            this._updateToolbar();
            this.bodyEditor.focus();
        });
        this.cnBulletBtn.addEventListener('click', (e) => {
            e.preventDefault();
            document.execCommand('insertUnorderedList');
            this._updateToolbar();
            this.bodyEditor.focus();
        });
        this.cnHeadingBtn.addEventListener('click', (e) => {
            e.preventDefault();
            // Toggle between heading and paragraph
            const sel = window.getSelection();
            if (sel.rangeCount > 0) {
                const parent = sel.anchorNode.parentElement;
                if (parent && parent.tagName === 'H3') {
                    document.execCommand('formatBlock', false, 'p');
                } else {
                    document.execCommand('formatBlock', false, 'h3');
                }
            }
            this.bodyEditor.focus();
        });

        // Update toolbar state on selection change
        document.addEventListener('selectionchange', () => {
            if (this.bodyEditor.contains(document.activeElement) ||
                document.activeElement === this.bodyEditor) {
                this._updateToolbar();
            }
        });

        // ── Notes list — delegate edit/delete/expand ──
        this.notesList.addEventListener('click', (e) => {
            const card = e.target.closest('.cn-note-card');
            if (!card) return;

            if (e.target.closest('.cn-note-edit-btn')) {
                this._openEditor(card.dataset.id);
            } else if (e.target.closest('.cn-note-delete-btn')) {
                this._confirmDeleteNote(card.dataset.id);
            } else if (e.target.closest('.cn-note-card-header')) {
                this._toggleNoteExpanded(card.dataset.id);
            }
        });

        // ── In-Course Notes Search ──
        this.notesSearchInput.addEventListener('input', () => this._onNotesSearch());
        this.notesSearchClear.addEventListener('click', () => {
            this.notesSearchInput.value = '';
            this.notesFilterQuery = '';
            this.notesSearchClear.classList.add('hidden');
            this._renderNotesList();
        });
    }

    /* ── Private: Search ─────────────────────────────── */

    _onSearch() {
        const query = this.searchInput.value.trim();

        if (!query) {
            this.searchClear.classList.add('hidden');
            this.searchResults.classList.add('hidden');
            return;
        }

        this.searchClear.classList.remove('hidden');

        const results = this.storage.searchNotesByHeading(query);
        this.searchResults.innerHTML = '';

        if (results.length === 0) {
            this.searchResults.innerHTML = '<div class="cn-search-empty">No notes found</div>';
            this.searchResults.classList.remove('hidden');
            return;
        }

        results.forEach(result => {
            const item = document.createElement('div');
            item.className = 'cn-search-result-item';
            item.dataset.courseId = result.courseId;
            item.dataset.noteId = result.note.id;

            const heading = document.createElement('span');
            heading.className = 'cn-search-result-heading';
            // Highlight matching text
            const regex = new RegExp(`(${this._escapeRegex(query)})`, 'gi');
            heading.innerHTML = result.note.heading.replace(regex, '<mark>$1</mark>');

            const course = document.createElement('span');
            course.className = 'cn-search-result-course';
            course.textContent = result.courseName;

            item.appendChild(heading);
            item.appendChild(course);
            this.searchResults.appendChild(item);
        });

        this.searchResults.classList.remove('hidden');
    }

    _escapeRegex(str) {
        return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    /**
     * Filters the currently open course's notes by heading/content.
     */
    _onNotesSearch() {
        this.notesFilterQuery = this.notesSearchInput.value.trim();
        this.notesSearchClear.classList.toggle('hidden', !this.notesFilterQuery);
        this._renderNotesList();
    }

    _toggleNoteExpanded(noteId) {
        const card = this.notesList.querySelector(`.cn-note-card[data-id="${noteId}"]`);
        if (!card) return;

        const isExpanded = card.classList.toggle('expanded');
        if (isExpanded) {
            this.expandedNoteIds.add(noteId);
        } else {
            this.expandedNoteIds.delete(noteId);
        }
    }

    /* ── Private: Course CRUD ────────────────────────── */

    _addCourse() {
        const name = this.addCourseInput.value.trim();
        if (!name) return;

        const course = this.storage.addCourse(name);
        this.addCourseModal.classList.add('hidden');
        this._renderCourseList();
        this._updateStats();
        this._selectCourse(course.id);
        this.showToast('Course created!');
    }

    _renameCourse() {
        if (!this.selectedCourseId) return;
        const name = this.renameInput.value.trim();
        if (!name) return;

        this.storage.renameCourse(this.selectedCourseId, name);
        this.renameCourseModal.classList.add('hidden');
        this.courseNameEl.textContent = name;
        this._renderCourseList();
        this.showToast('Course renamed!');
    }

    _confirmDeleteCourse(courseId) {
        const course = this.storage.getCourseById(courseId);
        if (!course) return;

        this.confirmTitle.textContent = 'Delete Course';
        this.confirmMessage.textContent = `Are you sure you want to delete "${course.name}" and all its notes? This cannot be undone.`;
        this.confirmModal.classList.remove('hidden');

        // Set up one-time handler
        this._confirmAction = () => {
            this.storage.deleteCourse(courseId);
            if (this.selectedCourseId === courseId) {
                this.selectedCourseId = null;
                this._showEmptyState();
                this._closeEditor();
            }
            this._renderCourseList();
            this._updateStats();
            this.confirmModal.classList.add('hidden');
            this.showToast('Course deleted');
            this._confirmAction = null;
        };

        // Bind confirm once
        const handler = () => {
            if (this._confirmAction) this._confirmAction();
            this.confirmOkBtn.removeEventListener('click', handler);
        };
        // Remove old listeners by cloning
        const newOk = this.confirmOkBtn.cloneNode(true);
        this.confirmOkBtn.parentNode.replaceChild(newOk, this.confirmOkBtn);
        this.confirmOkBtn = newOk;
        this.confirmOkBtn.addEventListener('click', handler);

        const newCancel = this.confirmCancelBtn.cloneNode(true);
        this.confirmCancelBtn.parentNode.replaceChild(newCancel, this.confirmCancelBtn);
        this.confirmCancelBtn = newCancel;
        this.confirmCancelBtn.addEventListener('click', () => {
            this.confirmModal.classList.add('hidden');
            this._confirmAction = null;
        });
    }

    _selectCourse(courseId) {
        this.selectedCourseId = courseId;
        const course = this.storage.getCourseById(courseId);
        if (!course) return;

        // Update sidebar active state
        this.courseList.querySelectorAll('.cn-course-item').forEach(el => {
            el.classList.toggle('active', el.dataset.id === courseId);
        });

        // Show course view
        this.emptyState.classList.add('hidden');
        this.courseView.classList.remove('hidden');
        this.courseNameEl.textContent = course.name;

        // Close editor if open
        this._closeEditor();

        // Reset in-course search and collapse notes for a clean view
        this.notesFilterQuery = '';
        this.notesSearchInput.value = '';
        this.notesSearchClear.classList.add('hidden');
        this.expandedNoteIds.clear();

        // Render notes
        this._renderNotesList();
    }

    /* ── Private: Note CRUD ──────────────────────────── */

    _openEditor(noteId) {
        this.editingNoteId = noteId;
        this.editorSection.classList.remove('hidden');

        if (noteId) {
            // Edit existing note
            this.editorTitle.textContent = 'Edit Note';
            const notes = this.storage.getCourseNotes(this.selectedCourseId);
            const note = notes.find(n => n.id === noteId);
            if (note) {
                this.headingInput.value = note.heading;
                this.bodyEditor.innerHTML = note.content;
            }
        } else {
            // New note
            this.editorTitle.textContent = 'New Note';
            this.headingInput.value = '';
            this.bodyEditor.innerHTML = '';
        }

        // Scroll to editor
        this.editorSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => this.headingInput.focus(), 150);
    }

    _closeEditor() {
        this.editorSection.classList.add('hidden');
        this.editingNoteId = null;
        this.headingInput.value = '';
        this.bodyEditor.innerHTML = '';
    }

    _saveNote() {
        const heading = this.headingInput.value.trim();
        const content = this.bodyEditor.innerHTML;

        if (!heading) {
            this.showToast('Please enter a heading', 'error');
            this.headingInput.focus();
            return;
        }

        if (!this.bodyEditor.innerText.trim()) {
            this.showToast('Please enter note content', 'error');
            this.bodyEditor.focus();
            return;
        }

        if (this.editingNoteId) {
            // Update existing
            this.storage.updateCourseNote(this.selectedCourseId, this.editingNoteId, {
                heading,
                content
            });
            this.showToast('Note updated!');
        } else {
            // Create new
            this.storage.addCourseNote(this.selectedCourseId, heading, content);
            this.showToast('Note saved!');
        }

        this._closeEditor();
        this._renderNotesList();
        this._updateStats();
    }

    _confirmDeleteNote(noteId) {
        this.confirmTitle.textContent = 'Delete Note';
        this.confirmMessage.textContent = 'Are you sure you want to delete this note? This cannot be undone.';
        this.confirmModal.classList.remove('hidden');

        this._confirmAction = () => {
            this.storage.deleteCourseNote(this.selectedCourseId, noteId);
            this._renderNotesList();
            this._updateStats();
            this.confirmModal.classList.add('hidden');
            this.showToast('Note deleted');
            this._confirmAction = null;
        };

        const handler = () => {
            if (this._confirmAction) this._confirmAction();
            this.confirmOkBtn.removeEventListener('click', handler);
        };
        const newOk = this.confirmOkBtn.cloneNode(true);
        this.confirmOkBtn.parentNode.replaceChild(newOk, this.confirmOkBtn);
        this.confirmOkBtn = newOk;
        this.confirmOkBtn.addEventListener('click', handler);

        const newCancel = this.confirmCancelBtn.cloneNode(true);
        this.confirmCancelBtn.parentNode.replaceChild(newCancel, this.confirmCancelBtn);
        this.confirmCancelBtn = newCancel;
        this.confirmCancelBtn.addEventListener('click', () => {
            this.confirmModal.classList.add('hidden');
            this._confirmAction = null;
        });
    }

    /* ── Private: Rendering ──────────────────────────── */

    _showEmptyState() {
        this.emptyState.classList.remove('hidden');
        this.courseView.classList.add('hidden');
    }

    _renderCourseList() {
        const courses = this.storage.getCourses();
        this.courseList.innerHTML = '';

        if (courses.length === 0) {
            this.courseList.innerHTML = '<div class="cn-course-empty">No courses yet</div>';
            return;
        }

        courses.forEach(course => {
            const noteCount = this.storage.getCourseNotes(course.id).length;

            const item = document.createElement('div');
            item.className = 'cn-course-item' + (this.selectedCourseId === course.id ? ' active' : '');
            item.dataset.id = course.id;

            const icon = document.createElement('span');
            icon.className = 'cn-course-icon';
            icon.textContent = '📘';

            const info = document.createElement('div');
            info.className = 'cn-course-info';

            const name = document.createElement('span');
            name.className = 'cn-course-name';
            name.textContent = course.name;

            const count = document.createElement('span');
            count.className = 'cn-course-count';
            count.textContent = `${noteCount} note${noteCount !== 1 ? 's' : ''}`;

            info.appendChild(name);
            info.appendChild(count);

            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'cn-course-delete-btn';
            deleteBtn.title = 'Delete course';
            deleteBtn.textContent = '✕';

            item.appendChild(icon);
            item.appendChild(info);
            item.appendChild(deleteBtn);
            this.courseList.appendChild(item);
        });
    }

    _renderNotesList() {
        if (!this.selectedCourseId) return;

        const notes = this.storage.getCourseNotes(this.selectedCourseId);
        this.notesList.innerHTML = '';

        if (notes.length === 0) {
            this.notesEmpty.textContent = 'No notes in this course yet. Click ＋ New Note to start.';
            this.notesEmpty.classList.remove('hidden');
            return;
        }

        // Sort newest first
        const sorted = [...notes].sort(
            (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
        );

        // Filter by in-course search query (heading + content)
        const query = this.notesFilterQuery.toLowerCase();
        const filtered = query
            ? sorted.filter(note =>
                note.heading.toLowerCase().includes(query) ||
                this._stripHtml(note.content).toLowerCase().includes(query)
              )
            : sorted;

        if (filtered.length === 0) {
            this.notesEmpty.textContent = 'No notes match your search.';
            this.notesEmpty.classList.remove('hidden');
            return;
        }

        this.notesEmpty.classList.add('hidden');

        filtered.forEach(note => {
            const card = document.createElement('div');
            card.className = 'cn-note-card content-card';
            if (this.expandedNoteIds.has(note.id)) {
                card.classList.add('expanded');
            }
            card.dataset.id = note.id;

            // Header row
            const header = document.createElement('div');
            header.className = 'cn-note-card-header';

            const heading = document.createElement('h3');
            heading.className = 'cn-note-heading';
            heading.textContent = note.heading;

            const chevron = document.createElement('span');
            chevron.className = 'cn-note-chevron';
            chevron.textContent = '▾';

            const timestamp = document.createElement('span');
            timestamp.className = 'cn-note-timestamp';
            timestamp.textContent = this._formatDate(note.updatedAt);

            const actions = document.createElement('div');
            actions.className = 'cn-note-actions';

            const editBtn = document.createElement('button');
            editBtn.className = 'cn-note-edit-btn icon-btn';
            editBtn.title = 'Edit note';
            editBtn.textContent = '✏';

            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'cn-note-delete-btn icon-btn cn-delete-icon';
            deleteBtn.title = 'Delete note';
            deleteBtn.textContent = '🗑';

            actions.appendChild(editBtn);
            actions.appendChild(deleteBtn);

            header.appendChild(heading);
            header.appendChild(timestamp);
            header.appendChild(actions);
            header.appendChild(chevron);

            // Content (only visible when the card is expanded)
            const content = document.createElement('div');
            content.className = 'cn-note-content';
            content.innerHTML = note.content;

            card.appendChild(header);
            card.appendChild(content);
            this.notesList.appendChild(card);
        });
    }

    _updateStats() {
        const stats = this.storage.getCourseStats();
        this.statsCourses.textContent = `${stats.courseCount} course${stats.courseCount !== 1 ? 's' : ''}`;
        this.statsNotes.textContent = `${stats.noteCount} note${stats.noteCount !== 1 ? 's' : ''}`;
    }

    _updateToolbar() {
        this.cnBoldBtn.classList.toggle('active', document.queryCommandState('bold'));
        this.cnItalicBtn.classList.toggle('active', document.queryCommandState('italic'));
        this.cnUnderlineBtn.classList.toggle('active', document.queryCommandState('underline'));
        this.cnBulletBtn.classList.toggle('active', document.queryCommandState('insertUnorderedList'));
    }

    _scrollToNote(noteId) {
        this.expandedNoteIds.add(noteId);
        this._renderNotesList();

        setTimeout(() => {
            const card = this.notesList.querySelector(`.cn-note-card[data-id="${noteId}"]`);
            if (card) {
                card.scrollIntoView({ behavior: 'smooth', block: 'center' });
                card.classList.add('cn-note-highlight');
                setTimeout(() => card.classList.remove('cn-note-highlight'), 2000);
            }
        }, 200);
    }

    /* ── Private: Helpers ────────────────────────────── */

    _stripHtml(html) {
        const tmp = document.createElement('div');
        tmp.innerHTML = html;
        return tmp.textContent || tmp.innerText || '';
    }

    _formatDate(isoString) {
        const date = new Date(isoString);
        const now = new Date();
        const diff = now - date;

        // Less than 1 minute
        if (diff < 60000) return 'Just now';

        // Less than 1 hour
        if (diff < 3600000) {
            const mins = Math.floor(diff / 60000);
            return `${mins}m ago`;
        }

        // Less than 24 hours
        if (diff < 86400000) {
            const hours = Math.floor(diff / 3600000);
            return `${hours}h ago`;
        }

        // Otherwise show date
        return date.toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
        });
    }
}
