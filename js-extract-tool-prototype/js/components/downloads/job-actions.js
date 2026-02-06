/**
 * Job Actions Component
 * Handlers for job actions (download, aggregate, retry, remove)
 */

import { getJobById } from '../../storage/jobs-store.js';
import { downloadNativeCSV, downloadAggregatedCSV, downloadMetadata } from '../../services/csv-generator.js';
import { computeAggregation } from '../../services/aggregation-service.js';

/**
 * Handle native resolution CSV download
 * @param {string} jobId - Job ID
 */
export async function handleDownloadNative(jobId) {
    try {
        console.log(`Downloading native CSV for job ${jobId}`);
        
        // Show loading indicator
        showLoadingNotification('Generating CSV...');
        
        await downloadNativeCSV(jobId);
        
        hideLoadingNotification();
        showSuccessNotification('CSV download started');
        
    } catch (error) {
        console.error('Failed to download native CSV:', error);
        hideLoadingNotification();
        showErrorNotification(`Failed to generate CSV: ${error.message}`);
    }
}

/**
 * Handle aggregated CSV download
 * @param {string} jobId - Job ID
 * @param {string} period - 'daily' or 'monthly'
 */
export async function handleDownloadAggregated(jobId, period) {
    try {
        console.log(`Downloading ${period} aggregated CSV for job ${jobId}`);
        
        // Show loading indicator
        showLoadingNotification(`Generating ${period} CSV...`);
        
        await downloadAggregatedCSV(jobId, period);
        
        hideLoadingNotification();
        showSuccessNotification('CSV download started');
        
    } catch (error) {
        console.error(`Failed to download ${period} CSV:`, error);
        hideLoadingNotification();
        showErrorNotification(`Failed to generate CSV: ${error.message}`);
    }
}

/**
 * Handle metadata JSON download
 * @param {string} jobId - Job ID
 */
export async function handleDownloadMetadata(jobId) {
    try {
        console.log(`Downloading metadata for job ${jobId}`);
        
        await downloadMetadata(jobId);
        
        showSuccessNotification('Metadata download started');
        
    } catch (error) {
        console.error('Failed to download metadata:', error);
        showErrorNotification(`Failed to generate metadata: ${error.message}`);
    }
}

/**
 * Handle aggregation trigger
 * @param {string} jobId - Job ID
 * @param {string} period - 'daily' or 'monthly'
 */
export async function handleTriggerAggregation(jobId, period) {
    try {
        console.log(`Triggering ${period} aggregation for job ${jobId}`);
        
        // Get job to check configuration
        const job = await getJobById(jobId);
        
        if (!job) {
            throw new Error('Job not found');
        }
        
        // Show confirmation
        const confirmed = confirm(
            `Generate ${period} aggregation?\n\n` +
            `This will compute statistics (${job.aggregationStats?.join(', ') || 'mean'}) ` +
            `for all variables, depths, and sites. This may take a few minutes.`
        );
        
        if (!confirmed) return;
        
        // Show loading notification
        showLoadingNotification(`Computing ${period} aggregation...`);
        
        // Listen for aggregation progress events
        const progressHandler = (event) => {
            if (event.detail.jobId === jobId) {
                updateLoadingNotification(`Computing ${period} aggregation... ${event.detail.percent}%`);
            }
        };
        document.addEventListener('aggregationProgress', progressHandler);
        
        // Listen for aggregation complete event
        const completeHandler = (event) => {
            if (event.detail.jobId === jobId) {
                document.removeEventListener('aggregationProgress', progressHandler);
                document.removeEventListener('aggregationComplete', completeHandler);
                hideLoadingNotification();
                showSuccessNotification(`${period} aggregation complete! You can now download it.`);
                
                // Reload page to show new download option
                setTimeout(() => location.reload(), 1500);
            }
        };
        document.addEventListener('aggregationComplete', completeHandler);
        
        // Trigger aggregation (runs in Web Worker)
        await computeAggregation(jobId, period, job.aggregationStats || ['mean']);
        
    } catch (error) {
        console.error(`Failed to trigger ${period} aggregation:`, error);
        hideLoadingNotification();
        showErrorNotification(`Failed to compute aggregation: ${error.message}`);
    }
}

/**
 * Show loading notification
 */
function showLoadingNotification(message) {
    let notification = document.getElementById('loading-notification');
    
    if (!notification) {
        notification = document.createElement('div');
        notification.id = 'loading-notification';
        notification.className = 'notification notification-loading';
        document.body.appendChild(notification);
    }
    
    notification.innerHTML = `
        <div class="notification-content">
            <div class="spinner spinner-sm"></div>
            <span>${message}</span>
        </div>
    `;
    notification.style.display = 'block';
}

/**
 * Update loading notification message
 */
function updateLoadingNotification(message) {
    const notification = document.getElementById('loading-notification');
    if (notification) {
        const span = notification.querySelector('span');
        if (span) {
            span.textContent = message;
        }
    }
}

/**
 * Hide loading notification
 */
function hideLoadingNotification() {
    const notification = document.getElementById('loading-notification');
    if (notification) {
        notification.style.display = 'none';
    }
}

/**
 * Show success notification
 */
function showSuccessNotification(message) {
    showNotification(message, 'success');
}

/**
 * Show error notification
 */
function showErrorNotification(message) {
    showNotification(message, 'error');
}

/**
 * Show notification
 */
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <span>${message}</span>
            <button class="notification-close">&times;</button>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    // Auto-hide after 5 seconds
    setTimeout(() => {
        notification.style.opacity = '0';
        setTimeout(() => notification.remove(), 300);
    }, 5000);
    
    // Close button
    const closeBtn = notification.querySelector('.notification-close');
    closeBtn.addEventListener('click', () => {
        notification.style.opacity = '0';
        setTimeout(() => notification.remove(), 300);
    });
}
