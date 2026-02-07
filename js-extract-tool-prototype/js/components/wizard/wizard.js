/**
 * Wizard Controller
 * 
 * Manages the 4-step extraction wizard flow:
 * 1. Sites - Select/import sites
 * 2. Variables - Choose model and variables
 * 3. Options - Date range, depths, interpolation
 * 4. Review - Summary and submission
 */

import { getState, setState, subscribe } from '../../state.js';
import { StepSites } from './step-sites.js';
import { StepVariables } from './step-variables.js';
import { StepOptions } from './step-options.js';
import { StepReview } from './step-review.js';

export function Wizard(container) {
    const element = document.createElement('div');
    element.className = 'wizard';
    
    // Build wizard HTML
    element.innerHTML = `
        <div class="wizard-header">
            <h1>Create New Extraction</h1>
            <div class="step-indicator" id="step-indicator">
                <div class="step active" data-step="1">
                    <div class="step-number">1</div>
                    <div class="step-label">Sites</div>
                </div>
                <div class="step-connector"></div>
                <div class="step" data-step="2">
                    <div class="step-number">2</div>
                    <div class="step-label">Variables</div>
                </div>
                <div class="step-connector"></div>
                <div class="step" data-step="3">
                    <div class="step-number">3</div>
                    <div class="step-label">Options</div>
                </div>
                <div class="step-connector"></div>
                <div class="step" data-step="4">
                    <div class="step-number">4</div>
                    <div class="step-label">Review</div>
                </div>
            </div>
        </div>
        
        <div class="wizard-content" id="wizard-content">
            <!-- Step content injected here -->
        </div>
        
        <div class="wizard-navigation">
            <button id="wizard-back" class="btn btn-secondary" style="display: none;">
                Back
            </button>
            <button id="wizard-next" class="btn btn-primary" disabled>
                Next Step
            </button>
        </div>
    `;
    
    container.appendChild(element);
    
    // Get references
    const stepIndicator = element.querySelector('#step-indicator');
    const contentContainer = element.querySelector('#wizard-content');
    const backButton = element.querySelector('#wizard-back');
    const nextButton = element.querySelector('#wizard-next');
    
    // Step components
    const steps = {
        1: null,
        2: null,
        3: null,
        4: null
    };
    
    // Initialize wizard state if needed
    const state = getState();
    if (!state.wizard) {
        setState('wizard', {
            currentStep: 1,
            sites: [],
            model: null,
            variables: [],
            depths: [],
            dateRange: { start: null, end: null },
            interpolation: 'nearest',
            extrapolation: true
        });
    }
    
    // Render current step
    function renderStep(stepNumber) {
        // Clear content
        contentContainer.innerHTML = '';
        
        // Update step indicator
        stepIndicator.querySelectorAll('.step').forEach(step => {
            const num = parseInt(step.dataset.step);
            step.classList.remove('active', 'completed');
            if (num === stepNumber) {
                step.classList.add('active');
            } else if (num < stepNumber) {
                step.classList.add('completed');
            }
        });
        
        // Update navigation buttons
        backButton.style.display = stepNumber > 1 ? 'inline-block' : 'none';
        nextButton.textContent = stepNumber === 4 ? 'Submit' : 'Next Step';
        
        // Render step component
        switch (stepNumber) {
            case 1:
                if (!steps[1]) {
                    steps[1] = StepSites(contentContainer, {
                        onValidationChange: (isValid) => {
                            nextButton.disabled = !isValid;
                        }
                    });
                } else {
                    // Re-append existing step element
                    contentContainer.appendChild(steps[1]);
                    // Re-validate to update button state
                    const sites = getState().wizard.sites;
                    nextButton.disabled = sites.length === 0 || sites.length > 2000;
                }
                break;
            case 2:
                if (!steps[2]) {
                    steps[2] = StepVariables(contentContainer, {
                        onValidationChange: (isValid) => {
                            nextButton.disabled = !isValid;
                        }
                    });
                } else {
                    contentContainer.appendChild(steps[2]);
                    // Call lifecycle method to check if re-validation needed
                    if (steps[2]._onStepShow) {
                        steps[2]._onStepShow();
                    }
                    // Re-validate button state
                    const wizardData = getState().wizard;
                    nextButton.disabled = !wizardData.model || wizardData.variables.length === 0;
                }
                break;
            case 3:
                if (!steps[3]) {
                    steps[3] = StepOptions(contentContainer, {
                        onValidationChange: (isValid) => {
                            nextButton.disabled = !isValid;
                        }
                    });
                } else {
                    contentContainer.appendChild(steps[3]);
                    // Re-validate to update button state
                    const wizardData = getState().wizard;
                    nextButton.disabled = !wizardData.dateRange.start || !wizardData.dateRange.end;
                }
                break;
            case 4:
                // Always recreate Step 4 to trigger validation
                steps[4] = StepReview(contentContainer, {
                    onSubmit: handleSubmit
                });
                
                // Disable submit button until validation completes
                nextButton.disabled = true;
                
                // Listen for validation complete event
                steps[4].addEventListener('validationComplete', (e) => {
                    nextButton.disabled = false;
                });
                break;
        }
        
        // Update state
        setState('wizard.currentStep', stepNumber);
    }
    
    // Navigation handlers
    function handleNext() {
        const currentStep = getState().wizard.currentStep;
        
        if (currentStep === 4) {
            handleSubmit();
        } else {
            renderStep(currentStep + 1);
        }
    }
    
    function handleBack() {
        const currentStep = getState().wizard.currentStep;
        if (currentStep > 1) {
            renderStep(currentStep - 1);
        }
    }
    
    async function handleSubmit() {
        try {
            nextButton.disabled = true;
            nextButton.textContent = 'Submitting...';
            
            const wizardData = getState().wizard;
            const validation = wizardData.validation;
            
            // Import necessary modules
            const { createJob } = await import('../../storage/jobs-store.js');
            const { createChunkingPlan } = await import('../../services/chunk-manager.js');
            const { startDownload } = await import('../../services/download-manager.js');
            
            // Use validated sites with grid cell data from Step 4 validation
            const sitesWithCellData = validation?.results || wizardData.sites;
            
            // Prepare job configuration for chunking plan
            const jobConfig = {
                sites: sitesWithCellData.map(s => ({
                    name: s.name,
                    lat: s.lat,
                    lon: s.lon,
                    i: s.cell?.i || 0,
                    j: s.cell?.j || 0,
                    status: s.status,
                    cell: s.cell,
                    nearestCells: s.nearestCells,
                    weights: s.weights,
                    method: s.method,
                    distanceKm: s.distanceKm || 0,
                    botz: s.botz,
                    depthWarnings: s.depthWarnings
                })),
                variables: wizardData.variables.map(v => v.id),
                depths: wizardData.depths,
                startDate: wizardData.dateRange.start,
                endDate: wizardData.dateRange.end,
                interpolation: wizardData.interpolation,
                extrapolation: wizardData.extrapolation,
                temporalResolution: wizardData.model.time?.resolution || 'hourly'
            };
            
            // Create chunking plan
            const chunkingPlan = createChunkingPlan(jobConfig, wizardData.model);
            
            // Create job with chunking plan
            const job = await createJob({
                title: `${wizardData.model.name} - ${wizardData.variables.map(v => v.name).join(', ')}`,
                modelId: wizardData.model.id,
                variables: jobConfig.variables,
                depths: jobConfig.depths,
                sites: jobConfig.sites,
                startDate: jobConfig.startDate,
                endDate: jobConfig.endDate,
                temporalResolution: jobConfig.temporalResolution,
                interpolation: jobConfig.interpolation,
                extrapolation: jobConfig.extrapolation,
                spatialClusters: chunkingPlan.spatialClusters,
                totalChunks: chunkingPlan.totalChunks,
                chunks: chunkingPlan.chunks
            });
            
            console.log('Job created:', job.jobId, 'with', chunkingPlan.totalChunks, 'chunks');
            
            // Start download in background
            startDownload(job.jobId, wizardData.model).catch(error => {
                console.error('Download failed:', error);
            });
            
            // Reset wizard
            setState('wizard', {
                currentStep: 1,
                sites: [],
                model: null,
                variables: [],
                depths: [],
                dateRange: { start: null, end: null },
                interpolation: 'nearest',
                extrapolation: true,
                validation: null
            });
            
            // Navigate to downloads page
            window.location.hash = '#/downloads';
            
        } catch (error) {
            console.error('Failed to submit job:', error);
            alert('Failed to create extraction job. Please try again.');
            nextButton.disabled = false;
            nextButton.textContent = 'Submit';
        }
    }
    
    // Attach event listeners
    nextButton.addEventListener('click', handleNext);
    backButton.addEventListener('click', handleBack);
    
    // Render initial step
    renderStep(state.wizard.currentStep);
    
    return element;
}
