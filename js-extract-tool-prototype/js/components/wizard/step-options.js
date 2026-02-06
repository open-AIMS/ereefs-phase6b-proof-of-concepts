/**
 * Step 3: Options
 * 
 * Allows users to:
 * - Select date range
 * - Select depths (for depth-dependent variables)
 * - Choose interpolation method
 */

import { getState, setState } from '../../state.js';

export function StepOptions(container, { onValidationChange }) {
    const element = document.createElement('div');
    element.className = 'step-options';
    
    element.innerHTML = `
        <h2>Step 3: Extraction Options</h2>
        <p class="step-description">
            Configure the time period, depths, and interpolation method for your extraction.
        </p>
        
        <div class="options-layout">
            <div class="option-section">
                <h3>Date Range</h3>
                <div class="date-range-inputs">
                    <div class="date-input-group">
                        <label for="start-date">Start Date</label>
                        <input type="date" id="start-date" class="form-control" />
                        <span class="date-limit" id="start-date-limit"></span>
                    </div>
                    <div class="date-input-group">
                        <label for="end-date">End Date</label>
                        <input type="date" id="end-date" class="form-control" />
                        <span class="date-limit" id="end-date-limit"></span>
                    </div>
                </div>
                <div id="date-validation" class="validation-feedback"></div>
            </div>
            
            <div class="option-section">
                <h3>Depths</h3>
                <div id="depths-container">
                    <!-- Depths loaded based on model -->
                </div>
            </div>
            
            <div class="option-section">
                <h3>Interpolation Method</h3>
                <div class="radio-group">
                    <label class="radio-item">
                        <input type="radio" name="interpolation" value="nearest" checked />
                        <div class="radio-content">
                            <strong>Nearest Neighbour</strong>
                            <span class="help-text">Use value from closest grid cell (fastest)</span>
                        </div>
                    </label>
                    <label class="radio-item">
                        <input type="radio" name="interpolation" value="bilinear" />
                        <div class="radio-content">
                            <strong>Bilinear</strong>
                            <span class="help-text">Weighted average from surrounding 2×2 grid cells (smoother)</span>
                        </div>
                    </label>
                </div>
                
                <div class="extrapolation-section" style="margin-top: var(--spacing-lg);">
                    <h4>Extrapolation for Nearshore Sites</h4>
                    <div id="extrapolation-option">
                        <!-- Populated by JavaScript -->
                    </div>
                </div>
            </div>
        </div>
    `;
    
    container.appendChild(element);
    
    // Get references
    const startDateInput = element.querySelector('#start-date');
    const endDateInput = element.querySelector('#end-date');
    const startDateLimit = element.querySelector('#start-date-limit');
    const endDateLimit = element.querySelector('#end-date-limit');
    const dateValidation = element.querySelector('#date-validation');
    const depthsContainer = element.querySelector('#depths-container');
    const interpolationInputs = element.querySelectorAll('input[name="interpolation"]');
    const extrapolationOption = element.querySelector('#extrapolation-option');
    
    // Load model info
    const wizardState = getState().wizard;
    const model = wizardState.model;
    
    if (!model) {
        element.innerHTML = '<p class="error">Please select a model in Step 2</p>';
        return element;
    }
    
    // Set date limits
    startDateInput.min = model.time.startDate;
    startDateInput.max = model.time.endDate;
    endDateInput.min = model.time.startDate;
    endDateInput.max = model.time.endDate;
    
    startDateLimit.textContent = `Available: ${model.time.startDate} to ${model.time.endDate}`;
    endDateLimit.textContent = `Available: ${model.time.startDate} to ${model.time.endDate}`;
    
    // Load existing values
    if (wizardState.dateRange.start) {
        startDateInput.value = wizardState.dateRange.start;
    }
    if (wizardState.dateRange.end) {
        endDateInput.value = wizardState.dateRange.end;
    }
    if (wizardState.interpolation) {
        const radio = element.querySelector(`input[value="${wizardState.interpolation}"]`);
        if (radio) radio.checked = true;
    }
    
    // Render depths
    renderDepths();
    
    // Render extrapolation option
    renderExtrapolation();
    
    // Event handlers
    startDateInput.addEventListener('change', handleDateChange);
    endDateInput.addEventListener('change', handleDateChange);
    
    interpolationInputs.forEach(input => {
        input.addEventListener('change', (e) => {
            setState('wizard.interpolation', e.target.value);
        });
    });
    
    // Initial validation
    validateDates();
    
    function renderExtrapolation() {
        const extrapolateSites = wizardState.extrapolateSites || [];
        const enabled = extrapolateSites.length > 0;
        
        if (!enabled) {
            extrapolationOption.innerHTML = `
                <div class="extrapolation-disabled">
                    <label style="opacity: 0.5; cursor: not-allowed;">
                        <input type="checkbox" id="extrapolation-checkbox" disabled />
                        <span>Enable extrapolation for nearshore sites</span>
                    </label>
                    <p class="help-text">No sites require extrapolation</p>
                </div>
            `;
            setState('wizard.extrapolation', false);
        } else {
            const siteList = extrapolateSites.slice(0, 4).map(s => 
                `${s.name} (${s.distanceKm.toFixed(2)} km)`
            ).join(', ');
            const moreCount = extrapolateSites.length > 4 ? ` and ${extrapolateSites.length - 4} more` : '';
            
            extrapolationOption.innerHTML = `
                <div class="extrapolation-enabled">
                    <label>
                        <input type="checkbox" id="extrapolation-checkbox" 
                               ${wizardState.extrapolation !== false ? 'checked' : ''} />
                        <span>Enable extrapolation for nearshore sites</span>
                    </label>
                    <p class="help-text">
                        <strong>${extrapolateSites.length} site${extrapolateSites.length > 1 ? 's' : ''}</strong> 
                        on land near water: ${siteList}${moreCount}
                    </p>
                    <p class="help-text" style="margin-top: 0.25rem;">
                        Uses inverse distance weighting to estimate values from nearby wet cells
                    </p>
                </div>
            `;
            
            // Set default if not already set
            if (wizardState.extrapolation === undefined) {
                setState('wizard.extrapolation', true);
            }
            
            // Add event listener
            const checkbox = extrapolationOption.querySelector('#extrapolation-checkbox');
            checkbox.addEventListener('change', (e) => {
                setState('wizard.extrapolation', e.target.checked);
            });
        }
    }
    
    function renderDepths() {
        // Check if any selected variables are depth-dependent
        const hasDepthVars = wizardState.variables.some(v => v.depthDependent);
        
        if (!hasDepthVars) {
            depthsContainer.innerHTML = '<p class="info">Selected variables are depth-independent (2D surface only)</p>';
            setState('wizard.depths', []);
            return;
        }
        
        // Show depth selector
        const depths = model.depths.values;
        
        depthsContainer.innerHTML = `
            <div class="depths-info">
                <p>Select depths for extraction (meters below surface):</p>
            </div>
            <div class="depths-checkboxes">
                ${depths.map(depth => `
                    <label class="depth-item">
                        <input type="checkbox" class="depth-checkbox" 
                               value="${depth}"
                               ${wizardState.depths.includes(depth) ? 'checked' : ''} />
                        <span>${Math.abs(depth).toFixed(2)}m</span>
                    </label>
                `).join('')}
            </div>
            <div class="depth-shortcuts">
                <button class="btn btn-sm btn-secondary" id="select-all-depths">Select All</button>
                <button class="btn btn-sm btn-secondary" id="select-surface-depths">Surface Only (0-10m)</button>
                <button class="btn btn-sm btn-secondary" id="clear-depths">Clear All</button>
            </div>
        `;
        
        // Attach handlers
        const checkboxes = depthsContainer.querySelectorAll('.depth-checkbox');
        checkboxes.forEach(cb => {
            cb.addEventListener('change', handleDepthChange);
        });
        
        depthsContainer.querySelector('#select-all-depths').addEventListener('click', () => {
            checkboxes.forEach(cb => cb.checked = true);
            handleDepthChange();
        });
        
        depthsContainer.querySelector('#select-surface-depths').addEventListener('click', () => {
            checkboxes.forEach(cb => {
                const depth = parseFloat(cb.value);
                cb.checked = Math.abs(depth) <= 10;
            });
            handleDepthChange();
        });
        
        depthsContainer.querySelector('#clear-depths').addEventListener('click', () => {
            checkboxes.forEach(cb => cb.checked = false);
            handleDepthChange();
        });
    }
    
    function handleDepthChange() {
        const checkedDepths = Array.from(depthsContainer.querySelectorAll('.depth-checkbox:checked'))
            .map(cb => parseFloat(cb.value));
        
        setState('wizard.depths', checkedDepths);
        updateValidation();
    }
    
    function handleDateChange() {
        validateDates();
        updateValidation();
    }
    
    function validateDates() {
        const startDate = startDateInput.value;
        const endDate = endDateInput.value;
        
        if (!startDate || !endDate) {
            dateValidation.innerHTML = '<span class="warning">Please select both start and end dates</span>';
            dateValidation.className = 'validation-feedback warning';
            return false;
        }
        
        // Check if end is after start
        if (new Date(endDate) <= new Date(startDate)) {
            dateValidation.innerHTML = '<span class="error">End date must be after start date</span>';
            dateValidation.className = 'validation-feedback error';
            return false;
        }
        
        // Check if within model range
        const modelStart = new Date(model.time.startDate);
        const modelEnd = new Date(model.time.endDate);
        const reqStart = new Date(startDate);
        const reqEnd = new Date(endDate);
        
        if (reqStart < modelStart || reqEnd > modelEnd) {
            dateValidation.innerHTML = '<span class="error">Date range must be within model availability</span>';
            dateValidation.className = 'validation-feedback error';
            return false;
        }
        
        // Calculate duration
        const durationDays = Math.ceil((reqEnd - reqStart) / (1000 * 60 * 60 * 24));
        
        // Update state
        setState('wizard.dateRange', { start: startDate, end: endDate });
        
        // Show success with duration
        dateValidation.innerHTML = `<span class="success">✓ ${durationDays} days selected</span>`;
        dateValidation.className = 'validation-feedback success';
        
        // Warn if very long
        if (durationDays > 365) {
            dateValidation.innerHTML += '<br><span class="warning">⚠ Large date range may result in long download times</span>';
        }
        
        return true;
    }
    
    function updateValidation() {
        const dateRange = getState().wizard.dateRange;
        const depths = getState().wizard.depths;
        const variables = getState().wizard.variables;
        
        // Check if dates are valid
        const datesValid = dateRange.start && dateRange.end && 
                          new Date(dateRange.end) > new Date(dateRange.start);
        
        // Check if depths are required and selected
        const hasDepthVars = variables.some(v => v.depthDependent);
        const depthsValid = !hasDepthVars || depths.length > 0;
        
        const isValid = datesValid && depthsValid;
        onValidationChange(isValid);
    }
    
    return element;
}
