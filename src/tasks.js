/**
 * TasksManager — Today's tasks and recurring-task management.
 *
 * "Today" view shows the day's task list with checkboxes and a progress bar.
 * "Manage Recurring" view lets users add, edit, and delete recurring tasks
 * that are copied into every new day.
 */
class TasksManager {
    constructor(storage, { onTasksChanged }) {
        this.storage = storage;
        this.onTasksChanged = onTasksChanged;

        this.currentDate = storage.today();

        // The ID currently being edited or deleted (for modal callbacks)
        this._editingId = null;
        this._deletingId = null;

        // Priority sort order
        this.PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };
        this.PRIORITY_LABELS = { high: 'High', medium: 'Medium', low: 'Low' };

        // Cache DOM elements — tabs
        this.tabToday = document.getElementById('tasks-tab-today');
        this.tabManage = document.getElementById('tasks-tab-manage');
        this.viewToday = document.getElementById('tasks-today-view');
        this.viewManage = document.getElementById('tasks-manage-view');

        // Today view
        this.todayList = document.getElementById('tasks-today-list');
        this.emptyMsg = document.getElementById('tasks-empty-msg');
        this.progressFill = document.getElementById('tasks-progress-fill');
        this.progressText = document.getElementById('tasks-progress-text');

        // Manage view
        this.recurringList = document.getElementById('recurring-tasks-list');
        this.addInput = document.getElementById('task-add-input');
        this.addPriority = document.getElementById('task-add-priority');
        this.addBtn = document.getElementById('task-add-btn');

        // Edit modal
        this.editModal = document.getElementById('task-edit-modal');
        this.editTitle = document.getElementById('task-edit-title');
        this.editPriority = document.getElementById('task-edit-priority');
        this.editSaveBtn = document.getElementById('task-edit-save-btn');
        this.editCancelBtn = document.getElementById('task-edit-cancel-btn');

        // Confirm modal
        this.confirmModal = document.getElementById('confirm-modal');
        this.confirmTitle = document.getElementById('confirm-modal-title');
        this.confirmMessage = document.getElementById('confirm-modal-message');
        this.confirmOkBtn = document.getElementById('confirm-ok-btn');
        this.confirmCancelBtn = document.getElementById('confirm-cancel-btn');

        this._bindEvents();
    }

    /* ── Public methods ──────────────────────────────── */

    /**
     * Load tasks for the given date and render both views.
     */
    loadDay(dateStr) {
        this.currentDate = dateStr;
        this._renderTodayView();
        this._renderManageView();
    }

    /* ── Private: Event binding ──────────────────────── */

    _bindEvents() {
        // Tab switching
        this.tabToday.addEventListener('click', () => this._switchTab('today'));
        this.tabManage.addEventListener('click', () => this._switchTab('manage'));

        // Add recurring task
        this.addBtn.addEventListener('click', () => this._addRecurringTask());
        this.addInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                this._addRecurringTask();
            }
        });

        // Today list — delegate checkbox clicks
        this.todayList.addEventListener('change', (e) => {
            if (!e.target.classList.contains('task-checkbox')) return;
            const item = e.target.closest('.task-item');
            if (!item) return;
            this._toggleTask(item.dataset.id, e.target.checked);
        });

        // Manage list — delegate edit/delete clicks
        this.recurringList.addEventListener('click', (e) => {
            const item = e.target.closest('.recurring-task-item');
            if (!item) return;

            if (e.target.closest('.edit-btn')) {
                this._openEditModal(item.dataset.id);
            } else if (e.target.closest('.delete-btn')) {
                this._openConfirmModal(item.dataset.id);
            }
        });

        // Edit modal buttons
        this.editSaveBtn.addEventListener('click', () => this._saveEdit());
        this.editCancelBtn.addEventListener('click', () => {
            this.editModal.classList.add('hidden');
            this._editingId = null;
        });

        // Confirm modal buttons
        this.confirmOkBtn.addEventListener('click', () => this._confirmDelete());
        this.confirmCancelBtn.addEventListener('click', () => {
            this.confirmModal.classList.add('hidden');
            this._deletingId = null;
        });
    }

    /* ── Private: Tab switching ──────────────────────── */

    _switchTab(tab) {
        if (tab === 'today') {
            this.tabToday.classList.add('active');
            this.tabManage.classList.remove('active');
            this.viewToday.classList.remove('hidden');
            this.viewManage.classList.add('hidden');
        } else {
            this.tabManage.classList.add('active');
            this.tabToday.classList.remove('active');
            this.viewManage.classList.remove('hidden');
            this.viewToday.classList.add('hidden');
        }
    }

    /* ── Private: Today view rendering ───────────────── */

    _renderTodayView() {
        const dayData = this.storage.getDayData(this.currentDate);
        const tasks = dayData ? dayData.tasks : [];

        this.todayList.innerHTML = '';

        if (tasks.length === 0) {
            this.emptyMsg.classList.remove('hidden');
            this._updateProgress(0, 0);
            return;
        }

        this.emptyMsg.classList.add('hidden');

        // Sort: high → medium → low
        const sorted = [...tasks].sort(
            (a, b) => (this.PRIORITY_ORDER[a.priority] || 1) - (this.PRIORITY_ORDER[b.priority] || 1)
        );

        sorted.forEach(task => {
            const div = document.createElement('div');
            div.className = 'task-item' + (task.completed ? ' completed' : '');
            div.dataset.id = task.taskId;

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.className = 'task-checkbox';
            checkbox.checked = task.completed;

            const title = document.createElement('span');
            title.className = 'task-title';
            title.textContent = task.title;

            const badge = document.createElement('span');
            badge.className = `priority-badge ${task.priority}`;
            badge.textContent = this.PRIORITY_LABELS[task.priority] || task.priority;

            div.appendChild(checkbox);
            div.appendChild(title);
            div.appendChild(badge);
            this.todayList.appendChild(div);
        });

        const completed = tasks.filter(t => t.completed).length;
        this._updateProgress(completed, tasks.length);
    }

    _updateProgress(completed, total) {
        const pct = total > 0 ? (completed / total) * 100 : 0;
        this.progressFill.style.width = `${pct}%`;
        this.progressText.textContent = `${completed} / ${total} completed`;
    }

    /* ── Private: Toggle task completion ─────────────── */

    _toggleTask(taskId, completed) {
        const dayData = this.storage.getDayData(this.currentDate);
        if (!dayData) return;

        const task = dayData.tasks.find(t => t.taskId === taskId);
        if (task) {
            task.completed = completed;
            this.storage.saveDayData(this.currentDate, dayData);
        }

        this._renderTodayView();
        this.onTasksChanged();
    }

    /* ── Private: Manage view rendering ──────────────── */

    _renderManageView() {
        const recurring = this.storage.getRecurringTasks();
        this.recurringList.innerHTML = '';

        recurring.forEach(task => {
            const div = document.createElement('div');
            div.className = 'recurring-task-item';
            div.dataset.id = task.id;

            const title = document.createElement('span');
            title.className = 'task-title';
            title.textContent = task.title;

            const badge = document.createElement('span');
            badge.className = `priority-badge ${task.priority}`;
            badge.textContent = this.PRIORITY_LABELS[task.priority] || task.priority;

            const editBtn = document.createElement('button');
            editBtn.className = 'task-action-btn edit-btn';
            editBtn.title = 'Edit';
            editBtn.textContent = '✏';

            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'task-action-btn delete-btn';
            deleteBtn.title = 'Delete';
            deleteBtn.textContent = '🗑';

            div.appendChild(title);
            div.appendChild(badge);
            div.appendChild(editBtn);
            div.appendChild(deleteBtn);
            this.recurringList.appendChild(div);
        });
    }

    /* ── Private: Add recurring task ─────────────────── */

    _addRecurringTask() {
        const title = this.addInput.value.trim();
        if (!title) return;

        const priority = this.addPriority.value;
        const newTask = this.storage.addRecurringTask(title, priority);

        // Sync with today's task list if today is already initialized
        const todayStr = this.storage.today();
        const todayData = this.storage.getDayData(todayStr);
        if (todayData) {
            if (!todayData.tasks.some(t => t.taskId === newTask.id)) {
                todayData.tasks.push({
                    taskId: newTask.id,
                    title: newTask.title,
                    priority: newTask.priority,
                    completed: false
                });
                this.storage.saveDayData(todayStr, todayData);
            }
        }

        this.addInput.value = '';
        this._renderManageView();

        // If viewing today, immediately refresh the view and notify app controller
        if (this.currentDate === todayStr) {
            this._renderTodayView();
            this.onTasksChanged();
        }
    }

    /* ── Private: Edit modal ─────────────────────────── */

    _openEditModal(id) {
        this._editingId = id;
        const recurring = this.storage.getRecurringTasks();
        const task = recurring.find(t => t.id === id);
        if (!task) return;

        this.editTitle.value = task.title;
        this.editPriority.value = task.priority;
        this.editModal.classList.remove('hidden');
    }

    _saveEdit() {
        if (!this._editingId) return;

        const title = this.editTitle.value.trim();
        if (!title) return;

        const updated = this.storage.updateRecurringTask(this._editingId, {
            title,
            priority: this.editPriority.value
        });

        // Sync update with today's task list if today is initialized
        const todayStr = this.storage.today();
        const todayData = this.storage.getDayData(todayStr);
        if (todayData) {
            const todayTask = todayData.tasks.find(t => t.taskId === this._editingId);
            if (todayTask) {
                todayTask.title = title;
                todayTask.priority = this.editPriority.value;
                this.storage.saveDayData(todayStr, todayData);
            }
        }

        this.editModal.classList.add('hidden');
        this._editingId = null;
        this._renderManageView();

        // If viewing today, immediately refresh the view and notify app controller
        if (this.currentDate === todayStr) {
            this._renderTodayView();
            this.onTasksChanged();
        }
    }

    /* ── Private: Delete confirmation ────────────────── */

    _openConfirmModal(id) {
        this._deletingId = id;
        this.confirmTitle.textContent = 'Delete Task';
        this.confirmMessage.textContent = 'Are you sure you want to delete this recurring task? This cannot be undone.';
        this.confirmModal.classList.remove('hidden');
    }

    _confirmDelete() {
        if (!this._deletingId) return;

        this.storage.deleteRecurringTask(this._deletingId);

        // Remove from today's task list if today is initialized
        const todayStr = this.storage.today();
        const todayData = this.storage.getDayData(todayStr);
        if (todayData) {
            todayData.tasks = todayData.tasks.filter(t => t.taskId !== this._deletingId);
            this.storage.saveDayData(todayStr, todayData);
        }

        this.confirmModal.classList.add('hidden');
        this._deletingId = null;
        this._renderManageView();

        // If viewing today, immediately refresh the view and notify app controller
        if (this.currentDate === todayStr) {
            this._renderTodayView();
            this.onTasksChanged();
        }
    }
}
