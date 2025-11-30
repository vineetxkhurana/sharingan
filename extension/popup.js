/**
 * @fileoverview Sharingan popup script.
 * Handles UI interactions and persists state to chrome.storage.local.
 */

(function() {
    'use strict';

    const tog = document.getElementById('tog');
    const mode = document.getElementById('mode');
    const st = document.getElementById('st');

    /**
     * Updates status display.
     * @param {boolean} enabled - Whether filter is enabled.
     * @param {string} m - Current mode.
     */
    function updateStatus(enabled, m) {
        if (enabled && m !== 'off') {
            st.textContent = `Active: ${m}`;
            st.className = 'status on';
        } else {
            st.textContent = 'Inactive';
            st.className = 'status';
        }
    }

    /**
     * Saves state to storage.
     */
    function save() {
        const state = { enabled: tog.checked, mode: mode.value };
        chrome.storage.local.set(state);
        updateStatus(state.enabled, state.mode);
    }

    // Load initial state
    chrome.storage.local.get(['enabled', 'mode'], (r) => {
        tog.checked = r.enabled ?? false;
        mode.value = r.mode ?? 'off';
        updateStatus(tog.checked, mode.value);
    });

    tog.addEventListener('change', save);
    mode.addEventListener('change', save);
})();
