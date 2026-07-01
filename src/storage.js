/**
 * StorageManager — localStorage abstraction for Ronotes.
 *
 * Keys:
 *   ronotes_recurring_tasks  → [{id, title, priority, createdAt}]
 *   ronotes_day_YYYY-MM-DD   → {date, intention, tasks[], notes[], pomodoros}
 *   ronotes_settings         → {pomodoroWork, pomodoroBreak}
 *   ronotes_courses          → [{id, name, createdAt}]
 *   ronotes_cnotes_<courseId> → [{id, heading, content, createdAt, updatedAt}]
 */
class StorageManager {
    constructor() {
        this.RECURRING_KEY = 'ronotes_recurring_tasks';
        this.SETTINGS_KEY  = 'ronotes_settings';
        this.DAY_PREFIX    = 'ronotes_day_';
        this.COURSES_KEY   = 'ronotes_courses';
        this.CNOTES_PREFIX = 'ronotes_cnotes_';
    }

    /* ── Date helpers ────────────────────────────────── */

    formatDate(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    today() {
        return this.formatDate(new Date());
    }

    parseDate(dateStr) {
        const [y, m, d] = dateStr.split('-').map(Number);
        return new Date(y, m - 1, d);
    }

    /* ── Recurring tasks ─────────────────────────────── */

    getRecurringTasks() {
        return JSON.parse(localStorage.getItem(this.RECURRING_KEY) || '[]');
    }

    saveRecurringTasks(tasks) {
        localStorage.setItem(this.RECURRING_KEY, JSON.stringify(tasks));
    }

    addRecurringTask(title, priority = 'medium') {
        const tasks = this.getRecurringTasks();
        const task = {
            id: this._id(),
            title: title.trim(),
            priority,
            createdAt: new Date().toISOString()
        };
        tasks.push(task);
        this.saveRecurringTasks(tasks);
        return task;
    }

    updateRecurringTask(id, updates) {
        const tasks = this.getRecurringTasks();
        const idx = tasks.findIndex(t => t.id === id);
        if (idx === -1) return null;
        tasks[idx] = { ...tasks[idx], ...updates };
        this.saveRecurringTasks(tasks);
        return tasks[idx];
    }

    deleteRecurringTask(id) {
        const tasks = this.getRecurringTasks().filter(t => t.id !== id);
        this.saveRecurringTasks(tasks);
    }

    /* ── Day data ────────────────────────────────────── */

    getDayData(dateStr) {
        const raw = localStorage.getItem(this.DAY_PREFIX + dateStr);
        return raw ? JSON.parse(raw) : null;
    }

    saveDayData(dateStr, data) {
        localStorage.setItem(this.DAY_PREFIX + dateStr, JSON.stringify(data));
    }

    /**
     * Initialise a day's data. If it already exists, return it.
     * Otherwise, seed it with copies of the current recurring tasks.
     */
    initializeDay(dateStr) {
        let data = this.getDayData(dateStr);
        if (data) return data;

        const recurring = this.getRecurringTasks();
        data = {
            date: dateStr,
            intention: '',
            tasks: recurring.map(t => ({
                taskId: t.id,
                title: t.title,
                priority: t.priority,
                completed: false
            })),
            notes: [],
            pomodoros: 0
        };
        this.saveDayData(dateStr, data);
        return data;
    }

    hasDayData(dateStr) {
        return localStorage.getItem(this.DAY_PREFIX + dateStr) !== null;
    }

    /** Returns an array of YYYY-MM-DD strings that have saved data. */
    getAllDaysWithData() {
        const days = [];
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith(this.DAY_PREFIX)) {
                days.push(key.slice(this.DAY_PREFIX.length));
            }
        }
        return days;
    }

    /** Get day data summary (completed/total tasks, note count) */
    getDaySummary(dateStr) {
        const data = this.getDayData(dateStr);
        if (!data) return null;
        const total = data.tasks.length;
        const done  = data.tasks.filter(t => t.completed).length;
        return {
            totalTasks: total,
            completedTasks: done,
            noteCount: data.notes.length,
            pomodoros: data.pomodoros || 0,
            hasIntention: !!data.intention
        };
    }

    /* ── Settings ─────────────────────────────────────── */

    getSettings() {
        const defaults = { pomodoroWork: 25, pomodoroBreak: 5 };
        const raw = localStorage.getItem(this.SETTINGS_KEY);
        return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
    }

    saveSettings(settings) {
        localStorage.setItem(this.SETTINGS_KEY, JSON.stringify(settings));
    }

    /* ══════════════════════════════════════════════════════
       COURSE NOTES — Storage methods
       ══════════════════════════════════════════════════════ */

    /* ── Courses ──────────────────────────────────────── */

    getCourses() {
        return JSON.parse(localStorage.getItem(this.COURSES_KEY) || '[]');
    }

    saveCourses(courses) {
        localStorage.setItem(this.COURSES_KEY, JSON.stringify(courses));
    }

    addCourse(name) {
        const courses = this.getCourses();
        const course = {
            id: this._id(),
            name: name.trim(),
            createdAt: new Date().toISOString()
        };
        courses.push(course);
        this.saveCourses(courses);
        // Initialize empty notes array for this course
        this.saveCourseNotes(course.id, []);
        return course;
    }

    renameCourse(id, newName) {
        const courses = this.getCourses();
        const idx = courses.findIndex(c => c.id === id);
        if (idx === -1) return null;
        courses[idx].name = newName.trim();
        this.saveCourses(courses);
        return courses[idx];
    }

    deleteCourse(id) {
        const courses = this.getCourses().filter(c => c.id !== id);
        this.saveCourses(courses);
        // Also remove all notes for this course
        localStorage.removeItem(this.CNOTES_PREFIX + id);
    }

    getCourseById(id) {
        return this.getCourses().find(c => c.id === id) || null;
    }

    /* ── Course Notes ─────────────────────────────────── */

    getCourseNotes(courseId) {
        const raw = localStorage.getItem(this.CNOTES_PREFIX + courseId);
        return raw ? JSON.parse(raw) : [];
    }

    saveCourseNotes(courseId, notes) {
        localStorage.setItem(this.CNOTES_PREFIX + courseId, JSON.stringify(notes));
    }

    addCourseNote(courseId, heading, content) {
        const notes = this.getCourseNotes(courseId);
        const note = {
            id: this._id(),
            heading: heading.trim(),
            content,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        notes.push(note);
        this.saveCourseNotes(courseId, notes);
        return note;
    }

    updateCourseNote(courseId, noteId, updates) {
        const notes = this.getCourseNotes(courseId);
        const idx = notes.findIndex(n => n.id === noteId);
        if (idx === -1) return null;
        notes[idx] = { ...notes[idx], ...updates, updatedAt: new Date().toISOString() };
        this.saveCourseNotes(courseId, notes);
        return notes[idx];
    }

    deleteCourseNote(courseId, noteId) {
        const notes = this.getCourseNotes(courseId).filter(n => n.id !== noteId);
        this.saveCourseNotes(courseId, notes);
    }

    /**
     * Search notes across all courses by heading.
     * Returns array of { courseId, courseName, note } objects.
     */
    searchNotesByHeading(query) {
        const q = query.toLowerCase().trim();
        if (!q) return [];

        const courses = this.getCourses();
        const results = [];

        courses.forEach(course => {
            const notes = this.getCourseNotes(course.id);
            notes.forEach(note => {
                if (note.heading.toLowerCase().includes(q)) {
                    results.push({
                        courseId: course.id,
                        courseName: course.name,
                        note
                    });
                }
            });
        });

        return results;
    }

    /**
     * Get total stats across all courses.
     */
    getCourseStats() {
        const courses = this.getCourses();
        let totalNotes = 0;
        courses.forEach(course => {
            totalNotes += this.getCourseNotes(course.id).length;
        });
        return { courseCount: courses.length, noteCount: totalNotes };
    }

    /* ── Utilities ─────────────────────────────────────── */

    _id() {
        return Date.now().toString(36) + Math.random().toString(36).substring(2, 11);
    }
}
