/**
 * Step 2: Variables
 * 
 * Allows users to:
 * - Select a model
 * - Load grid and validate sites
 * - Select variables
 * - Enable/disable extrapolation
 */

import { getState, setState } from '../../state.js';
import { loadConfiguration } from '../../services/config-loader.js';
import { GridLookup, fetchGridData } from '../../services/grid-lookup.js';

let gridLookup = null;
let loadingGrid = false;
let lastValidatedSiteHash = null; // Track when sites were last validated

// Cache for grid data by model ID (session-scoped)
const gridCache = new Map();

export function StepVariables(container, { onValidationChange }) {
    const element = document.createElement('div');
    element.className = 'step-variables';
    
    element.innerHTML = `
        <h2>Step 2: Select Variables</h2>
        <p class="step-description">
            Choose the model and variables to extract. 
            Sites will be validated against the selected model's grid.
        </p>
        
        <div class="variables-layout">
            <div class="model-section">
                <h3>Model</h3>
                <div id="model-selector" class="model-grid">
                    <!-- Models loaded here -->
                </div>
                
                <div id="grid-loading" class="grid-loading" style="display: none;">
                    <div class="spinner"></div>
                    <p>Loading grid data from THREDDS...</p>
                    <p class="loading-detail">This may take 3-5 seconds</p>
                </div>
                
                <div id="site-validation" class="site-validation" style="display: none;">
                    <h4>Site Validation Results</h4>
                    <div id="validation-summary"></div>
                    <div id="validation-details"></div>
                </div>
            </div>
            
            <div class="variables-section">
                <h3>Variables</h3>
                <div id="variables-list" class="variables-list">
                    <p class="placeholder">Select a model to view available variables</p>
                </div>
            </div>
        </div>
    `;
    
    container.appendChild(element);
    
    // Get references
    const modelSelector = element.querySelector('#model-selector');
    const variablesList = element.querySelector('#variables-list');
    const gridLoading = element.querySelector('#grid-loading');
    const siteValidation = element.querySelector('#site-validation');
    const validationSummary = element.querySelector('#validation-summary');
    const validationDetails = element.querySelector('#validation-details');
    
    // Load models
    loadModels();
    
    // Load existing selections
    const wizardState = getState().wizard;
    if (wizardState.model) {
        renderVariables(wizardState.model);
        if (wizardState.variables.length > 0) {
            selectVariables(wizardState.variables.map(v => v.id));
        }
    }
    
    async function loadModels() {
        try {
            const config = await loadConfiguration();
            const activeModels = config.models.filter(m => m.status === 'active');
            
            modelSelector.innerHTML = activeModels.map(model => `
                <div class="model-card ${wizardState.model?.id === model.id ? 'selected' : ''}" 
                     data-model-id="${model.id}">
                    <div class="model-name">${model.name}</div>
                    <div class="model-info">
                        <span class="model-resolution">${model.time.resolution || 'hourly'}</span>
                        <span class="model-dates">${model.time.startDate} to ${model.time.endDate}</span>
                    </div>
                </div>
            `).join('');
            
            // Attach click handlers
            modelSelector.querySelectorAll('.model-card').forEach(card => {
                card.addEventListener('click', () => handleModelSelect(card.dataset.modelId));
            });
            
        } catch (error) {
            console.error('Failed to load models:', error);
            modelSelector.innerHTML = '<p class="error">Failed to load models</p>';
        }
    }
    
    async function handleModelSelect(modelId) {
        try {
            const config = await loadConfiguration();
            const model = config.models.find(m => m.id === modelId);
            
            if (!model) {
                throw new Error('Model not found');
            }
            
            // Update UI
            modelSelector.querySelectorAll('.model-card').forEach(card => {
                card.classList.toggle('selected', card.dataset.modelId === modelId);
            });
            
            // Update state
            setState('wizard.model', model);
            setState('wizard.variables', []); // Clear variables when model changes
            
            // Render variables
            renderVariables(model);
            
            // Load grid and validate sites
            await loadGridAndValidateInternal(model);
            
        } catch (error) {
            console.error('Failed to select model:', error);
            alert('Failed to load model data');
        }
    }
    
    function renderVariables(model) {
        variablesList.innerHTML = `
            <div class="variable-categories">
                ${renderVariableCategory('Physical', model.variables.filter(v => 
                    ['temp', 'salt', 'u', 'v', 'w', 'eta'].includes(v.id)
                ))}
                ${renderVariableCategory('Biogeochemical', model.variables.filter(v => 
                    !['temp', 'salt', 'u', 'v', 'w', 'eta'].includes(v.id)
                ))}
            </div>
        `;
        
        // Attach handlers
        variablesList.querySelectorAll('.variable-checkbox').forEach(checkbox => {
            checkbox.addEventListener('change', handleVariableChange);
        });
        
        updateValidation();
    }
    
    function renderVariableCategory(category, variables) {
        if (variables.length === 0) return '';
        
        return `
            <div class="variable-category">
                <h4>${category}</h4>
                ${variables.map(v => `
                    <label class="variable-item">
                        <input type="checkbox" class="variable-checkbox" 
                               value="${v.id}" 
                               ${getState().wizard.variables.some(selected => selected.id === v.id) ? 'checked' : ''} />
                        <span class="variable-name">${v.name}</span>
                        <span class="variable-units">${v.units}</span>
                        ${v.depthDependent ? '<span class="depth-badge">3D</span>' : '<span class="depth-badge">2D</span>'}
                    </label>
                `).join('')}
            </div>
        `;
    }
    
    function handleVariableChange() {
        const model = getState().wizard.model;
        const checkedIds = Array.from(variablesList.querySelectorAll('.variable-checkbox:checked'))
            .map(cb => cb.value);
        
        const selectedVariables = model.variables.filter(v => checkedIds.includes(v.id));
        setState('wizard.variables', selectedVariables);
        
        updateValidation();
    }
    
    function selectVariables(variableIds) {
        variablesList.querySelectorAll('.variable-checkbox').forEach(checkbox => {
            checkbox.checked = variableIds.includes(checkbox.value);
        });
    }
    
    async function loadGridAndValidateInternal(model) {
        if (loadingGrid) return;
        
        try {
            loadingGrid = true;
            gridLoading.style.display = 'block';
            siteValidation.style.display = 'none';
            
            // Check if grid data is already cached for this model
            let gridData;
            if (gridCache.has(model.id)) {
                console.log(`[Grid Cache] Using cached grid for model: ${model.id}`);
                gridData = gridCache.get(model.id);
            } else {
                console.log(`[Grid Cache] Fetching grid for model: ${model.id}`);
                // Load grid using grid-lookup service
                gridData = await fetchGridData(model);
                // Cache the grid data
                gridCache.set(model.id, gridData);
                console.log(`[Grid Cache] Cached grid for model: ${model.id}`);
            }
            
            // Create grid lookup with model-specific extrapolation distance
            const maxDistanceKm = model.extrapolation?.maxDistanceKm || 6.0;
            gridLookup = new GridLookup(
                gridData.lat,
                gridData.lon,
                gridData.botz,
                -99.0,
                maxDistanceKm
            );
            
            // Validate sites
            validateSites();
            
        } catch (error) {
            console.error('Failed to load grid:', error);
            alert('Failed to load model grid. Please try again.');
            siteValidation.innerHTML = '<p class="error">Failed to load grid data</p>';
            siteValidation.style.display = 'block';
        } finally {
            loadingGrid = false;
            gridLoading.style.display = 'none';
        }
    }
    
    function validateSites() {
        if (!gridLookup) return;
        
        const sites = getState().wizard.sites;
        
        let insideCount = 0;
        let extrapolateCount = 0;
        let outsideCount = 0;
        const siteResults = [];
        const extrapolateSites = [];
        
        sites.forEach(site => {
            const result = gridLookup.classifyPoint(site.lat, site.lon, []);
            
            let status = '';
            let statusClass = '';
            
            if (result.type === 'inside') {
                insideCount++;
                status = 'Inside grid';
                statusClass = 'status-ok';
            } else if (result.type === 'extrapolate') {
                extrapolateCount++;
                extrapolateSites.push({
                    name: site.name,
                    distanceKm: result.distanceKm
                });
                status = `Near land (${result.distanceKm?.toFixed(2)} km from water)`;
                statusClass = 'status-warning';
            } else {
                outsideCount++;
                status = result.reason || 'Outside grid';
                statusClass = 'status-error';
            }
            
            siteResults.push({ site, status, statusClass });
        });
        
        // Store extrapolation sites in state for Step 3
        setState('wizard.extrapolateSites', extrapolateSites);
        
        // Display summary
        validationSummary.innerHTML = `
            <div class="validation-summary">
                <div class="summary-item summary-ok">
                    <span class="count">${insideCount}</span>
                    <span class="label">Inside Grid</span>
                </div>
                ${extrapolateCount > 0 ? `
                    <div class="summary-item summary-warning">
                        <span class="count">${extrapolateCount}</span>
                        <span class="label">Extrapolated</span>
                    </div>
                ` : ''}
                ${outsideCount > 0 ? `
                    <div class="summary-item summary-error">
                        <span class="count">${outsideCount}</span>
                        <span class="label">Outside Grid</span>
                    </div>
                ` : ''}
            </div>
        `;
        
        // Display details for problematic sites
        const problematicSites = siteResults.filter(r => r.statusClass !== 'status-ok');
        if (problematicSites.length > 0) {
            validationDetails.innerHTML = `
                <details ${problematicSites.length <= 10 ? 'open' : ''}>
                    <summary>Site Details (${problematicSites.length} sites need attention)</summary>
                    <table class="validation-table">
                        <thead>
                            <tr>
                                <th>Site</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${problematicSites.map(r => `
                                <tr>
                                    <td>${escapeHtml(r.site.name)}</td>
                                    <td><span class="status-badge ${r.statusClass}">${r.status}</span></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </details>
            `;
        } else {
            validationDetails.innerHTML = '<p class="success">✓ All sites are within the model grid</p>';
        }
        
        siteValidation.style.display = 'block';
        
        // Store validation results
        setState('wizard.siteValidation', siteResults);
        
        // Remember current site hash to detect future changes
        lastValidatedSiteHash = getState().wizard.siteHash || '';
    }
    
    function updateValidation() {
        const model = getState().wizard.model;
        const variables = getState().wizard.variables;
        
        const isValid = model && variables.length > 0;
        onValidationChange(isValid);
    }
    
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    // Function to check and re-validate if sites changed
    function checkAndRevalidate() {
        const wizardState = getState().wizard;
        const currentSiteHash = wizardState.siteHash || '';
        
        // Only re-validate if:
        // 1. A model is selected
        // 2. Sites have changed since last validation
        if (wizardState.model && lastValidatedSiteHash !== currentSiteHash) {
            console.log('[Step 2] Sites changed, re-validating...');
            loadGridAndValidateInternal(wizardState.model);
        }
    }
    
    // Attach lifecycle method for wizard to call when step is shown
    element._onStepShow = checkAndRevalidate;
    
    return element;
}
