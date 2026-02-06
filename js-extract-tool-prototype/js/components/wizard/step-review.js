/**
 * Step 4: Review
 * 
 * Displays a summary of all selections and allows submission
 */

import { getState } from '../../state.js';

export function StepReview(container, { onSubmit }) {
    const element = document.createElement('div');
    element.className = 'step-review';
    
    const wizardState = getState().wizard;
    
    // Calculate estimates
    const estimates = calculateEstimates(wizardState);
    
    element.innerHTML = `
        <h2>Step 4: Review & Submit</h2>
        <p class="step-description">
            Review your extraction configuration before submitting.
        </p>
        
        <div class="review-sections">
            <div class="review-section">
                <h3>Sites</h3>
                <div class="review-content">
                    <p><strong>${wizardState.sites.length}</strong> site(s) selected</p>
                    ${wizardState.sites.length <= 10 ? `
                        <ul class="site-list">
                            ${wizardState.sites.map(s => `
                                <li>${escapeHtml(s.name)} (${s.lat.toFixed(4)}, ${s.lon.toFixed(4)})</li>
                            `).join('')}
                        </ul>
                    ` : `
                        <details>
                            <summary>View all sites</summary>
                            <ul class="site-list">
                                ${wizardState.sites.map(s => `
                                    <li>${escapeHtml(s.name)} (${s.lat.toFixed(4)}, ${s.lon.toFixed(4)})</li>
                                `).join('')}
                            </ul>
                        </details>
                    `}
                </div>
            </div>
            
            <div class="review-section">
                <h3>Model & Variables</h3>
                <div class="review-content">
                    <p><strong>Model:</strong> ${wizardState.model.name}</p>
                    <p><strong>Variables:</strong> ${wizardState.variables.map(v => v.name).join(', ')}</p>
                    <p><strong>Extrapolation:</strong> ${wizardState.extrapolation ? 'Enabled' : 'Disabled'}</p>
                </div>
            </div>
            
            <div class="review-section">
                <h3>Options</h3>
                <div class="review-content">
                    <p><strong>Date Range:</strong> ${wizardState.dateRange.start} to ${wizardState.dateRange.end}</p>
                    <p><strong>Duration:</strong> ${estimates.durationDays} days</p>
                    ${wizardState.depths.length > 0 ? `
                        <p><strong>Depths:</strong> ${wizardState.depths.map(d => `${Math.abs(d).toFixed(2)}m`).join(', ')}</p>
                    ` : '<p><strong>Depths:</strong> Surface only (2D variables)</p>'}
                    <p><strong>Interpolation:</strong> ${wizardState.interpolation === 'bilinear' ? 'Bilinear' : 'Nearest Neighbour'}</p>
                </div>
            </div>
            
            <div class="review-section review-estimates">
                <h3>Estimated Download</h3>
                <div class="review-content">
                    <p class="estimate-main">
                        <strong>Time:</strong> ~${estimates.estimatedMinutes} minutes
                    </p>
                    <p class="estimate-detail">
                        <strong>Chunks:</strong> ${estimates.totalChunks} 
                        (${estimates.timeChunks} time × ${estimates.spatialClusters} spatial)
                    </p>
                    
                    ${estimates.estimatedMinutes > 30 ? `
                        <div class="warning-box">
                            <strong>⚠ Long Download Time</strong>
                            <p>This extraction will take a significant amount of time. 
                               Consider breaking it into smaller date ranges.</p>
                        </div>
                    ` : estimates.estimatedMinutes > 5 ? `
                        <div class="info-box">
                            <strong>ℹ Important</strong>
                            <p>Please keep your browser tab open during the download. 
                               You can resume if interrupted.</p>
                        </div>
                    ` : ''}
                </div>
            </div>
            
            <div class="review-section review-important">
                <h3>⚠ Important Information</h3>
                <div class="review-content">
                    <ul class="important-list">
                        <li>Downloads run in your browser. Storage is temporary.</li>
                        <li>Keep this browser tab open during download.</li>
                        <li>Download completed files promptly (within 7 days).</li>
                        <li>Clearing browser data will delete stored extractions.</li>
                    </ul>
                </div>
            </div>
        </div>
    `;
    
    container.appendChild(element);
    
    function calculateEstimates(state) {
        const startDate = new Date(state.dateRange.start);
        const endDate = new Date(state.dateRange.end);
        const durationDays = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));
        
        // Determine chunk size based on model resolution
        const isHourly = state.model.time.resolution === 'hourly' || !state.model.time.resolution;
        const daysPerChunk = isHourly ? 5 : 120; // 5 days for hourly, 120 for daily
        
        // Calculate time chunks
        const timeChunks = Math.ceil(durationDays / daysPerChunk);
        
        // Estimate spatial clusters (simplified - assume 1 cluster per 50 sites)
        const spatialClusters = Math.max(1, Math.ceil(state.sites.length / 50));
        
        // Total chunks
        const totalChunks = timeChunks * spatialClusters;
        
        // Estimate time (assume ~15 seconds per chunk)
        const secondsPerChunk = 15;
        const estimatedSeconds = totalChunks * secondsPerChunk;
        const estimatedMinutes = Math.ceil(estimatedSeconds / 60);
        
        return {
            durationDays,
            timeChunks,
            spatialClusters,
            totalChunks,
            estimatedMinutes
        };
    }
    
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    return element;
}
