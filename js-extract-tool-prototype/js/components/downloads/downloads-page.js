/**
 * Downloads Page Component
 * Displays all extraction jobs (pending, downloading, completed, failed)
 */

import { getState, subscribe } from '../../state.js';
import { getAllJobs } from '../../storage/jobs-store.js';
import { JobCard } from './job-card.js';
import { resumeJob } from '../../services/download-manager.js';

/**
 * Render the Downloads page
 * @param {HTMLElement} container - Container element
 */
export async function renderDownloadsPage(container) {
    container.innerHTML = `
        <div class="downloads-container">
            <div class="downloads-header">
                <h1>Downloads</h1>
                <p class="downloads-description">
                    Manage your extraction jobs. Downloads run in your browser and data is stored temporarily.
                    Please download completed files promptly.
                </p>
            </div>
            
            <div id="downloads-loading" class="loading-spinner">
                <div class="spinner"></div>
                <p>Loading jobs...</p>
            </div>
            
            <div id="downloads-content" style="display: none;">
                <div id="downloads-list" class="downloads-list">
                    <!-- Job cards will be inserted here -->
                </div>
                
                <div id="empty-state" class="empty-state" style="display: none;">
                    <p>No extraction jobs yet.</p>
                    <a href="#wizard" class="btn btn-primary">Start New Extraction</a>
                </div>
            </div>
        </div>
    `;
    
    // Load jobs from IndexedDB
    try {
        const jobs = await getAllJobs();
        
        const loadingEl = container.querySelector('#downloads-loading');
        const contentEl = container.querySelector('#downloads-content');
        const listEl = container.querySelector('#downloads-list');
        const emptyStateEl = container.querySelector('#empty-state');
        
        loadingEl.style.display = 'none';
        contentEl.style.display = 'block';
        
        if (jobs.length === 0) {
            emptyStateEl.style.display = 'block';
        } else {
            emptyStateEl.style.display = 'none';
            
            // Render job cards
            jobs.forEach(job => {
                const cardEl = JobCard(job);
                listEl.appendChild(cardEl);
            });
            
            // Resume in-progress jobs
            const inProgressJobs = jobs.filter(j => 
                j.status === 'downloading' || j.status === 'pending'
            );
            
            for (const job of inProgressJobs) {
                await resumeJob(job.jobId);
            }
        }
        
    } catch (error) {
        console.error('Failed to load jobs:', error);
        
        const loadingEl = container.querySelector('#downloads-loading');
        loadingEl.innerHTML = `
            <div class="error-message">
                <p>⚠ Failed to load jobs</p>
                <p>${error.message}</p>
            </div>
        `;
    }
    
    // Subscribe to state changes to update UI
    subscribe((state) => {
        refreshJobsList(container);
    });
    
    // Listen for job updates from download manager
    window.addEventListener('job-updated', (event) => {
        const { jobId, job } = event.detail;
        updateJobCard(container, jobId, job);
    });
}

/**
 * Refresh the jobs list
 * @param {HTMLElement} container - Container element
 */
async function refreshJobsList(container) {
    const listEl = container.querySelector('#downloads-list');
    const emptyStateEl = container.querySelector('#empty-state');
    
    if (!listEl) return;
    
    try {
        const jobs = await getAllJobs();
        
        if (jobs.length === 0) {
            listEl.innerHTML = '';
            emptyStateEl.style.display = 'block';
        } else {
            emptyStateEl.style.display = 'none';
            
            // Clear and re-render
            listEl.innerHTML = '';
            jobs.forEach(job => {
                const cardEl = JobCard(job);
                listEl.appendChild(cardEl);
            });
        }
        
    } catch (error) {
        console.error('Failed to refresh jobs list:', error);
    }
}

/**
 * Update a specific job card without refreshing entire list
 * @param {HTMLElement} container - Container element
 * @param {string} jobId - Job ID to update
 * @param {Object} job - Updated job data
 */
function updateJobCard(container, jobId, job) {
    const listEl = container.querySelector('#downloads-list');
    if (!listEl) return;
    
    // Find existing card
    const existingCard = listEl.querySelector(`[data-job-id="${jobId}"]`);
    if (!existingCard) {
        // Job card doesn't exist yet - do a full refresh
        refreshJobsList(container);
        return;
    }
    
    // Create new card and replace old one
    const newCard = JobCard(job);
    existingCard.replaceWith(newCard);
}
