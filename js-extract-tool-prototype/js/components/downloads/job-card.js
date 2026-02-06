/**
 * Job Card Component
 * Individual job display in downloads page
 */

import { 
    handleDownloadNative, 
    handleDownloadAggregated, 
    handleDownloadMetadata,
    handleTriggerAggregation 
} from './job-actions.js';
import { removeJob, cancelJob, retryJob } from '../../storage/jobs-store.js';
import { formatDateTimeLocal, formatDuration } from '../../utils/dates.js';

/**
 * Create a job card element
 * @param {Object} job - Job data
 * @returns {HTMLElement} Job card element
 */
export function JobCard(job) {
    const card = document.createElement('div');
    card.className = 'job-card';
    card.dataset.jobId = job.jobId;
    
    // Calculate storage age
    const ageIndicator = getStorageAgeIndicator(job);
    
    // Build card HTML based on job status
    card.innerHTML = `
        <div class="job-card-header">
            <div class="job-card-title-section">
                <h3 class="job-card-title">${escapeHtml(job.title || 'Untitled Extraction')}</h3>
                <div class="job-card-meta">
                    <span class="job-meta-item">
                        <strong>Model:</strong> ${escapeHtml(job.modelId)}
                    </span>
                    <span class="job-meta-item">
                        <strong>Sites:</strong> ${job.sites.length}
                    </span>
                    <span class="job-meta-item">
                        <strong>Variables:</strong> ${job.variables.length}
                    </span>
                    <span class="job-meta-item">
                        <strong>Date Range:</strong> ${job.startDate} to ${job.endDate}
                    </span>
                </div>
            </div>
            <div class="job-card-status">
                ${renderStatusBadge(job.status)}
                ${ageIndicator ? `<span class="storage-age-badge ${ageIndicator.class}">${ageIndicator.icon} ${ageIndicator.text}</span>` : ''}
            </div>
        </div>
        
        ${renderJobContent(job)}
    `;
    
    // Attach event listeners
    attachEventListeners(card, job);
    
    return card;
}

/**
 * Render job content based on status
 * @param {Object} job - Job data
 * @returns {string} HTML string
 */
function renderJobContent(job) {
    switch (job.status) {
        case 'pending':
            return renderPendingContent(job);
        case 'downloading':
        case 'resuming':
            return renderDownloadingContent(job);
        case 'completed':
            return renderCompletedContent(job);
        case 'failed':
            return renderFailedContent(job);
        case 'cancelled':
            return renderCancelledContent(job);
        default:
            return '';
    }
}

/**
 * Render pending job content
 */
function renderPendingContent(job) {
    return `
        <div class="job-card-body">
            <p class="job-status-message">Waiting to start...</p>
        </div>
        <div class="job-card-actions">
            <button class="btn btn-secondary btn-sm" data-action="cancel">Cancel</button>
        </div>
    `;
}

/**
 * Render downloading job content
 */
function renderDownloadingContent(job) {
    const progress = calculateProgress(job);
    const timeRemaining = estimateTimeRemaining(job);
    
    return `
        <div class="job-card-body">
            <div class="progress-section">
                <div class="progress-header">
                    <span class="progress-text">Downloading chunk ${job.currentChunk + 1} of ${job.totalChunks}</span>
                    <span class="progress-percentage">${progress}%</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-bar-fill" style="width: ${progress}%"></div>
                </div>
                ${timeRemaining ? `<p class="time-remaining">${timeRemaining}</p>` : ''}
            </div>
        </div>
        <div class="job-card-actions">
            <button class="btn btn-secondary btn-sm" data-action="cancel">Cancel</button>
        </div>
    `;
}

/**
 * Render completed job content
 */
function renderCompletedContent(job) {
    const completedTime = formatDateTimeLocal(job.completedTimestamp);
    const duration = job.startedTimestamp && job.completedTimestamp 
        ? formatDuration(job.startedTimestamp, job.completedTimestamp)
        : null;
    const isAggregating = job.aggregationProgress && job.aggregationProgress.status === 'computing';
    
    return `
        <div class="job-card-body">
            <p class="job-status-message">✓ Download completed ${completedTime}${duration ? ` (${duration})` : ''}</p>
            
            ${isAggregating ? renderAggregationProgress(job) : ''}
            
            ${job.availableOutputs && !isAggregating ? `
                <div class="outputs-section">
                    <h4>Available Downloads:</h4>
                    <ul class="outputs-list">
                        ${job.availableOutputs.hourly !== false ? '<li>✓ Hourly (native resolution)</li>' : ''}
                        ${job.availableOutputs.daily ? '<li>✓ Daily aggregated</li>' : ''}
                        ${job.availableOutputs.monthly ? '<li>✓ Monthly aggregated</li>' : ''}
                    </ul>
                </div>
            ` : ''}
        </div>
        <div class="job-card-actions">
            <div class="btn-group">
                <button class="btn btn-primary btn-sm dropdown-toggle" data-action="download-dropdown">
                    Download CSV
                </button>
                <div class="dropdown-menu" style="display: none;">
                    ${job.availableOutputs && job.availableOutputs.hourly !== false ? 
                        '<button class="dropdown-item" data-action="download-hourly">Hourly (Native)</button>' : ''}
                    ${job.availableOutputs && job.availableOutputs.daily ? 
                        '<button class="dropdown-item" data-action="download-daily">Daily Aggregated</button>' : ''}
                    ${job.availableOutputs && job.availableOutputs.monthly ? 
                        '<button class="dropdown-item" data-action="download-monthly">Monthly Aggregated</button>' : ''}
                </div>
            </div>
            
            ${(!job.availableOutputs || (!job.availableOutputs.daily && !job.availableOutputs.monthly)) && !isAggregating ? `
                <div class="btn-group">
                    <button class="btn btn-secondary btn-sm dropdown-toggle" data-action="aggregate-dropdown">
                        Generate Aggregation
                    </button>
                    <div class="dropdown-menu" style="display: none;">
                        ${!job.availableOutputs || !job.availableOutputs.daily ? 
                            '<button class="dropdown-item" data-action="aggregate-daily">Daily</button>' : ''}
                        ${!job.availableOutputs || !job.availableOutputs.monthly ? 
                            '<button class="dropdown-item" data-action="aggregate-monthly">Monthly</button>' : ''}
                    </div>
                </div>
            ` : ''}
            
            <button class="btn btn-secondary btn-sm" data-action="download-metadata">Download Metadata</button>
            <button class="btn btn-danger btn-sm" data-action="remove">Remove</button>
        </div>
    `;
}

/**
 * Render aggregation progress
 */
function renderAggregationProgress(job) {
    const progress = job.aggregationProgress.percent || 0;
    const period = job.aggregationProgress.period || 'unknown';
    
    return `
        <div class="progress-section aggregation-progress">
            <div class="progress-header">
                <span class="progress-text">Computing ${period} aggregation...</span>
                <span class="progress-percentage">${progress}%</span>
            </div>
            <div class="progress-bar">
                <div class="progress-bar-fill" style="width: ${progress}%"></div>
            </div>
        </div>
    `;
}

/**
 * Render failed job content
 */
function renderFailedContent(job) {
    return `
        <div class="job-card-body">
            <div class="error-box">
                <p class="error-title">⚠ Download failed</p>
                <p class="error-message">${escapeHtml(job.error?.message || 'Unknown error')}</p>
                ${job.error?.chunkIndex !== undefined ? 
                    `<p class="error-detail">Failed at chunk ${job.error.chunkIndex + 1} of ${job.totalChunks}</p>` : ''}
            </div>
        </div>
        <div class="job-card-actions">
            <button class="btn btn-primary btn-sm" data-action="retry">Retry</button>
            <button class="btn btn-danger btn-sm" data-action="remove">Remove</button>
        </div>
    `;
}

/**
 * Render cancelled job content
 */
function renderCancelledContent(job) {
    return `
        <div class="job-card-body">
            <p class="job-status-message">Download cancelled by user</p>
            <p class="job-status-detail">${job.completedChunks?.length || 0} of ${job.totalChunks} chunks completed</p>
        </div>
        <div class="job-card-actions">
            <button class="btn btn-primary btn-sm" data-action="resume">Resume</button>
            <button class="btn btn-danger btn-sm" data-action="remove">Remove</button>
        </div>
    `;
}

/**
 * Render status badge
 */
function renderStatusBadge(status) {
    const badges = {
        pending: '<span class="badge badge-secondary">Pending</span>',
        downloading: '<span class="badge badge-primary">Downloading</span>',
        resuming: '<span class="badge badge-primary">Resuming</span>',
        completed: '<span class="badge badge-success">Completed</span>',
        failed: '<span class="badge badge-danger">Failed</span>',
        cancelled: '<span class="badge badge-secondary">Cancelled</span>'
    };
    
    return badges[status] || '';
}

/**
 * Calculate download progress percentage
 */
function calculateProgress(job) {
    if (!job.totalChunks || job.totalChunks === 0) return 0;
    const completed = job.completedChunks?.length || 0;
    return Math.round((completed / job.totalChunks) * 100);
}

/**
 * Estimate time remaining for download
 */
function estimateTimeRemaining(job) {
    if (!job.recentChunkTimes || job.recentChunkTimes.length === 0) {
        return null;
    }
    
    // Calculate moving average of last 10 chunks
    const avgDurationMs = job.recentChunkTimes.reduce((sum, t) => sum + t, 0) / job.recentChunkTimes.length;
    const remainingChunks = job.totalChunks - (job.completedChunks?.length || 0);
    const remainingMs = remainingChunks * avgDurationMs;
    const remainingMinutes = Math.ceil(remainingMs / (1000 * 60));
    
    if (remainingMinutes < 1) {
        return '~Less than 1 minute remaining';
    } else if (remainingMinutes === 1) {
        return '~1 minute remaining';
    } else {
        return `~${remainingMinutes} minutes remaining`;
    }
}

/**
 * Get storage age indicator
 */
function getStorageAgeIndicator(job) {
    if (job.status !== 'completed' || !job.completedTimestamp) {
        return null;
    }
    
    const ageInDays = (Date.now() - job.completedTimestamp) / (1000 * 60 * 60 * 24);
    
    if (ageInDays < 3) {
        return { icon: '🟢', text: 'Fresh', class: 'age-fresh' };
    } else if (ageInDays < 7) {
        return { icon: '🟠', text: 'Download soon', class: 'age-warning' };
    } else {
        return { icon: '🔴', text: 'At risk - download now', class: 'age-danger' };
    }
}

/**
 * Attach event listeners to card
 */
function attachEventListeners(card, job) {
    // Cancel button
    const cancelBtn = card.querySelector('[data-action="cancel"]');
    if (cancelBtn) {
        cancelBtn.addEventListener('click', async () => {
            if (confirm('Cancel this download? Completed chunks will be preserved.')) {
                await cancelJob(job.jobId);
                location.reload(); // Simple refresh for now
            }
        });
    }
    
    // Retry button
    const retryBtn = card.querySelector('[data-action="retry"]');
    if (retryBtn) {
        retryBtn.addEventListener('click', async () => {
            await retryJob(job.jobId);
            location.reload();
        });
    }
    
    // Resume button
    const resumeBtn = card.querySelector('[data-action="resume"]');
    if (resumeBtn) {
        resumeBtn.addEventListener('click', async () => {
            await retryJob(job.jobId);
            location.reload();
        });
    }
    
    // Remove button
    const removeBtn = card.querySelector('[data-action="remove"]');
    if (removeBtn) {
        removeBtn.addEventListener('click', async () => {
            if (confirm('Remove this job? This will delete all downloaded data.')) {
                await removeJob(job.jobId);
                location.reload();
            }
        });
    }
    
    // Download dropdown toggle
    const downloadDropdownBtn = card.querySelector('[data-action="download-dropdown"]');
    if (downloadDropdownBtn) {
        downloadDropdownBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const dropdown = downloadDropdownBtn.nextElementSibling;
            const isVisible = dropdown.style.display !== 'none';
            
            // Close all other dropdowns
            document.querySelectorAll('.dropdown-menu').forEach(d => d.style.display = 'none');
            
            dropdown.style.display = isVisible ? 'none' : 'block';
        });
    }
    
    // Aggregate dropdown toggle
    const aggregateDropdownBtn = card.querySelector('[data-action="aggregate-dropdown"]');
    if (aggregateDropdownBtn) {
        aggregateDropdownBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const dropdown = aggregateDropdownBtn.nextElementSibling;
            const isVisible = dropdown.style.display !== 'none';
            
            // Close all other dropdowns
            document.querySelectorAll('.dropdown-menu').forEach(d => d.style.display = 'none');
            
            dropdown.style.display = isVisible ? 'none' : 'block';
        });
    }
    
    // Download actions
    const downloadHourlyBtn = card.querySelector('[data-action="download-hourly"]');
    if (downloadHourlyBtn) {
        downloadHourlyBtn.addEventListener('click', () => handleDownloadNative(job.jobId));
    }
    
    const downloadDailyBtn = card.querySelector('[data-action="download-daily"]');
    if (downloadDailyBtn) {
        downloadDailyBtn.addEventListener('click', () => handleDownloadAggregated(job.jobId, 'daily'));
    }
    
    const downloadMonthlyBtn = card.querySelector('[data-action="download-monthly"]');
    if (downloadMonthlyBtn) {
        downloadMonthlyBtn.addEventListener('click', () => handleDownloadAggregated(job.jobId, 'monthly'));
    }
    
    const downloadMetadataBtn = card.querySelector('[data-action="download-metadata"]');
    if (downloadMetadataBtn) {
        downloadMetadataBtn.addEventListener('click', () => handleDownloadMetadata(job.jobId));
    }
    
    // Aggregation actions
    const aggregateDailyBtn = card.querySelector('[data-action="aggregate-daily"]');
    if (aggregateDailyBtn) {
        aggregateDailyBtn.addEventListener('click', () => handleTriggerAggregation(job.jobId, 'daily'));
    }
    
    const aggregateMonthlyBtn = card.querySelector('[data-action="aggregate-monthly"]');
    if (aggregateMonthlyBtn) {
        aggregateMonthlyBtn.addEventListener('click', () => handleTriggerAggregation(job.jobId, 'monthly'));
    }
    
    // Close dropdowns when clicking outside
    document.addEventListener('click', () => {
        card.querySelectorAll('.dropdown-menu').forEach(d => d.style.display = 'none');
    });
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
