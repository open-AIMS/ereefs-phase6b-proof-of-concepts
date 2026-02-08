/**
 * Step 2: Variables
 * 
 * Allows users to:
 * - Select a model
 * - Select variables
 * 
 * Note: Grid loading and site validation are now handled in Step 4 (Review)
 * to provide full context for the validation results.
 */

import { getState, setState } from '../../state.js';
import { loadConfiguration } from '../../services/config-loader.js';

export function StepVariables(container, { onValidationChange }) {
    const element = document.createElement('div');
    element.className = 'step-variables';
    
    element.innerHTML = `
        <h2>Step 2: Select Variables</h2>
        <p class="step-description">
            Choose the model and variables to extract. 
            Sites will be validated against the selected model's grid in the Review step.
        </p>
        
        <div class="variables-layout">
            <div class="model-section">
                <h3>Model</h3>
                <div id="model-selector" class="model-grid">
                    <!-- Models loaded here -->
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
            
            const currentModel = getState().wizard.model;
            
            modelSelector.innerHTML = activeModels.map(model => `
                <div class="model-card ${currentModel?.id === model.id ? 'selected' : ''}" 
                     data-model-id="${model.id}">
                    <div class="model-name">${model.name}</div>
                    <div class="model-description">${model.description || ''}</div>
                    <div class="model-info">
                        <span class="model-resolution">${model.time.resolution || 'hourly'}</span> • 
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
            
            // Invalidate validation cache since model changed
            setState('wizard.validation', null);
            
            // Render variables
            renderVariables(model);
            
            updateValidation();
            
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
        
        // Invalidate validation cache since variables (and potentially depth requirements) changed
        setState('wizard.validation', null);
        
        updateValidation();
    }
    
    function selectVariables(variableIds) {
        variablesList.querySelectorAll('.variable-checkbox').forEach(checkbox => {
            checkbox.checked = variableIds.includes(checkbox.value);
        });
    }
    
    function updateValidation() {
        const model = getState().wizard.model;
        const variables = getState().wizard.variables;
        
        const isValid = model && variables.length > 0;
        onValidationChange(isValid);
    }
    
    return element;
}
