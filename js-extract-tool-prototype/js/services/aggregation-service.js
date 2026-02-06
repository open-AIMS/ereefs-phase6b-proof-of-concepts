/**
 * Aggregation Service
 * 
 * Manages temporal aggregation computation using Web Workers.
 * Provides interface for triggering aggregation and tracking progress.
 */

import { getJobById, updateJobAggregationProgress } from '../storage/jobs-store.js';
import { storeAggregation } from '../storage/aggregations-store.js';

/**
 * Start aggregation computation in background
 * @param {string} jobId - Job identifier
 * @param {string} period - 'daily' or 'monthly'
 * @param {Array<string>} statistics - Statistics to compute (e.g., ['mean', 'max', 'min'])
 * @returns {Promise<void>} Resolves when aggregation complete
 */
export async function computeAggregation(jobId, period, statistics) {
    const job = await getJobById(jobId);
    
    if (!job) {
        throw new Error(`Job ${jobId} not found`);
    }
    
    if (job.status !== 'completed') {
        throw new Error('Job must be completed before aggregation');
    }
    
    // Ensure mean is always included
    if (!statistics.includes('mean')) {
        statistics = ['mean', ...statistics];
    }
    
    // Update job state to show aggregation in progress
    await updateJobAggregationProgress(jobId, {
        period,
        percent: 0,
        status: 'computing',
        startedTimestamp: Date.now()
    });
    
    return new Promise((resolve, reject) => {
        // Create Web Worker (not as module to access IndexedDB directly)
        const worker = new Worker('/js/workers/aggregation-worker.js');
        
        worker.onmessage = async (e) => {
            if (e.data.type === 'progress') {
                // Update progress in job state
                await updateJobAggregationProgress(jobId, {
                    period,
                    percent: e.data.percent,
                    status: 'computing',
                    message: e.data.message
                });
                
                // Dispatch event for UI to listen
                window.dispatchEvent(new CustomEvent('aggregationProgress', {
                    detail: {
                        jobId,
                        period,
                        percent: e.data.percent,
                        message: e.data.message
                    }
                }));
                
            } else if (e.data.type === 'complete') {
                // Store aggregation result
                try {
                    await storeAggregation({
                        jobId,
                        period,
                        statistics,
                        data: e.data.result,
                        computedTimestamp: Date.now()
                    });
                    
                    // Update job to mark aggregation complete
                    await updateJobAggregationProgress(jobId, {
                        period,
                        percent: 100,
                        status: 'complete',
                        completedTimestamp: Date.now()
                    });
                    
                    // Mark this output as available
                    const updatedJob = await getJobById(jobId);
                    updatedJob.availableOutputs = updatedJob.availableOutputs || {};
                    updatedJob.availableOutputs[period] = true;
                    
                    // Store updated job
                    await updateJob(updatedJob);
                    
                    // Cleanup
                    worker.terminate();
                    
                    // Dispatch completion event
                    window.dispatchEvent(new CustomEvent('aggregationComplete', {
                        detail: { jobId, period }
                    }));
                    
                    resolve();
                    
                } catch (error) {
                    await handleAggregationError(jobId, period, error);
                    worker.terminate();
                    reject(error);
                }
                
            } else if (e.data.type === 'error') {
                await handleAggregationError(jobId, period, new Error(e.data.message));
                worker.terminate();
                reject(new Error(e.data.message));
            }
        };
        
        worker.onerror = async (error) => {
            await handleAggregationError(jobId, period, error);
            worker.terminate();
            reject(error);
        };
        
        // Start aggregation
        worker.postMessage({
            jobId,
            period,
            statistics
        });
    });
}

/**
 * Handle aggregation error
 * @param {string} jobId - Job identifier
 * @param {string} period - Aggregation period
 * @param {Error} error - Error object
 */
async function handleAggregationError(jobId, period, error) {
    await updateJobAggregationProgress(jobId, {
        period,
        percent: 0,
        status: 'failed',
        error: {
            message: error.message,
            timestamp: Date.now()
        }
    });
    
    window.dispatchEvent(new CustomEvent('aggregationError', {
        detail: { jobId, period, error: error.message }
    }));
}

/**
 * Update job in storage
 * @param {Object} job - Job object
 */
async function updateJob(job) {
    const db = await getDb();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(['jobs'], 'readwrite');
        const store = transaction.objectStore('jobs');
        const request = store.put(job);
        
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

/**
 * Get database connection
 */
async function getDb() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('ereefsExtractor', 1);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Check if aggregation exists for a job and period
 * @param {string} jobId - Job identifier
 * @param {string} period - 'daily' or 'monthly'
 * @returns {Promise<boolean>} True if aggregation exists
 */
export async function hasAggregation(jobId, period) {
    const job = await getJobById(jobId);
    return job?.availableOutputs?.[period] === true;
}

/**
 * Get aggregation progress for a job
 * @param {string} jobId - Job identifier
 * @returns {Promise<Object|null>} Aggregation progress or null
 */
export async function getAggregationProgress(jobId) {
    const job = await getJobById(jobId);
    return job?.aggregationProgress || null;
}
