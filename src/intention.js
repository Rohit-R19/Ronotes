/**
 * IntentionManager — Handles the daily intention / goal prompt.
 *
 * On the first visit each day it shows a modal asking for a focus intention.
 * The intention is then displayed in a banner at the top of the main panel.
 */
class IntentionManager {
    constructor(storage, { onIntentionSaved }) {
        this.storage = storage;
        this.onIntentionSaved = onIntentionSaved;

        // The date we are currently working with
        this.currentDate = storage.today();

        // Cache DOM elements
        this.modal = document.getElementById('intention-modal');
        this.modalInput = document.getElementById('intention-modal-input');
        this.saveBtn = document.getElementById('intention-modal-save-btn');
        this.skipBtn = document.getElementById('intention-modal-skip-btn');
        this.bar = document.getElementById('intention-bar');
        this.intentionText = document.getElementById('intention-text');
        this.editBtn = document.getElementById('intention-edit-btn');

        this._bindEvents();
    }

    /* ── Public methods ──────────────────────────────── */

    /**
     * If the day has no intention and dateStr is today, show the modal.
     */
    checkAndPrompt(dateStr) {
        this.currentDate = dateStr;
        const todayStr = this.storage.today();

        // Only prompt for today
        if (dateStr !== todayStr) return;

        const dayData = this.storage.getDayData(dateStr);
        if (dayData && dayData.intention) return; // already set

        // Show the modal
        this.modalInput.value = '';
        this.modal.classList.remove('hidden');
    }

    /**
     * Load and display the intention for any date.
     * Hides the bar if the date has no intention set.
     */
    loadIntention(dateStr) {
        this.currentDate = dateStr;
        const dayData = this.storage.getDayData(dateStr);

        if (dayData && dayData.intention) {
            this.intentionText.textContent = dayData.intention;
            this.bar.classList.remove('hidden');
        } else {
            this.intentionText.textContent = '';
            this.bar.classList.add('hidden');
        }
    }

    /* ── Private: Event binding ──────────────────────── */

    _bindEvents() {
        // Save intention from modal
        this.saveBtn.addEventListener('click', () => this._saveIntention());

        // Skip — just close modal
        this.skipBtn.addEventListener('click', () => {
            this.modal.classList.add('hidden');
        });

        // Edit button on the intention bar — re-open modal pre-filled
        this.editBtn.addEventListener('click', () => {
            const dayData = this.storage.getDayData(this.currentDate);
            this.modalInput.value = (dayData && dayData.intention) ? dayData.intention : '';
            this.modal.classList.remove('hidden');
        });

        // Enter key in textarea submits (Shift+Enter for newline)
        this.modalInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this._saveIntention();
            }
        });
    }

    /* ── Private: Save logic ─────────────────────────── */

    _saveIntention() {
        const text = this.modalInput.value.trim();
        if (!text) return; // don't save empty intention

        // Persist to storage
        const dayData = this.storage.initializeDay(this.currentDate);
        dayData.intention = text;
        this.storage.saveDayData(this.currentDate, dayData);

        // Update bar
        this.intentionText.textContent = text;
        this.bar.classList.remove('hidden');

        // Close modal
        this.modal.classList.add('hidden');

        // Notify app
        this.onIntentionSaved();
    }
}
