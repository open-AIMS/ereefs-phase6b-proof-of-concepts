/**
 * Global State Management
 * Simple reactive state for the application
 */

const state = {
    currentPage: 'landing',
    wizard: {
        currentStep: 1,
        sites: [],
        model: null,
        variables: [],
        depths: [],
        dateRange: { start: null, end: null },
        interpolation: 'nearest',
        extrapolation: true,  // Default to enabled
        temporalResolution: 'hourly',
        aggregationStats: ['mean'],
        // Validation cache - populated in Step 4
        // Contains: { modelId, siteHash, depths, results, insideCount, extrapolatedCount, outsideCount, depthWarningCount, cachedAt }
        validation: null
    },
    jobs: [],
    config: null
};

const listeners = new Set();

/**
 * Get the current state
 * @returns {Object} Current state
 */
export function getState() {
    return state;
}

/**
 * Set a value in state
 * @param {string} path - Dot-separated path (e.g., 'wizard.currentStep')
 * @param {*} value - Value to set
 */
export function setState(path, value) {
    const parts = path.split('.');
    let obj = state;
    
    // Navigate to parent object
    for (let i = 0; i < parts.length - 1; i++) {
        if (!(parts[i] in obj)) {
            obj[parts[i]] = {};
        }
        obj = obj[parts[i]];
    }
    
    // Set the value
    obj[parts[parts.length - 1]] = value;
    
    // Notify listeners
    notifyListeners();
}

/**
 * Subscribe to state changes
 * @param {Function} listener - Callback function
 * @returns {Function} Unsubscribe function
 */
export function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

/**
 * Notify all listeners of state change
 */
function notifyListeners() {
    listeners.forEach(fn => fn(state));
}

/**
 * Reset wizard state
 */
export function resetWizard() {
    state.wizard = {
        currentStep: 1,
        sites: [],
        model: null,
        variables: [],
        depths: [],
        dateRange: { start: null, end: null },
        interpolation: 'nearest',
        extrapolation: true,
        temporalResolution: 'hourly',
        aggregationStats: ['mean'],
        validation: null
    };
    notifyListeners();
}
