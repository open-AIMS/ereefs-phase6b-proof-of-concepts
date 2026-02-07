/**
 * Jobs Store
 * 
 * CRUD operations and state management for extraction jobs.
 * Jobs contain metadata, configuration, and progress tracking.
 */

import { getDatabase, isQuotaExceededError } from './db.js';

/**
 * Job status states
 */
export const JOB_STATUS = {
    PENDING: 'pending',
    DOWNLOADING: 'downloading',
    RESUMING: 'resuming',
    COMPLETED: 'completed',
    AGGREGATING: 'aggregating',
    FAILED: 'failed',
    CANCELLED: 'cancelled'
};

/**
 * Create a new job
 * @param {Object} jobData - Job configuration
 * @returns {Promise<Object>} Created job with jobId
 */
export async function createJob(jobData) {
    const db = await getDatabase();

    // Generate unique job ID
    const jobId = generateJobId();

    // Default job structure
    const job = {
        jobId,
        
        // User-provided
        title: jobData.title || 'Untitled Job',
        
        // Configuration
        modelId: jobData.modelId,
        variables: jobData.variables || [],
        depths: jobData.depths || [],
        sites: jobData.sites || [],
        startDate: jobData.startDate,
        endDate: jobData.endDate,
        temporalResolution: jobData.temporalResolution || 'hourly',
        aggregationStats: jobData.aggregationStats || ['mean'],
        interpolation: jobData.interpolation || 'nearest',
        
        // Chunking info
        spatialClusters: jobData.spatialClusters || [],
        totalChunks: jobData.totalChunks || 0,
        chunks: jobData.chunks || [],
        
        // State
        status: JOB_STATUS.PENDING,
        createdTimestamp: Date.now(),
        startedTimestamp: null,
        completedTimestamp: null,
        
        // Progress
        completedChunks: [],
        failedChunks: [],
        currentChunk: 0,
        recentChunkTimes: [], // Track last 10 chunk download times for time estimate
        
        // Error info
        error: null,
        
        // Available outputs
        availableOutputs: {
            hourly: false,
            daily: false,
            monthly: false
        },
        
        // Aggregation progress
        aggregationProgress: null
    };

    return new Promise((resolve, reject) => {
        const transaction = db.transaction('jobs', 'readwrite');
        const store = transaction.objectStore('jobs');
        const request = store.add(job);

        request.onsuccess = () => {
            console.log(`Job created: ${jobId}`);
            resolve(job);
        };

        request.onerror = () => {
            console.error('Failed to create job:', request.error);
            
            if (isQuotaExceededError(request.error)) {
                reject(new Error('Storage quota exceeded. Please remove old jobs.'));
            } else {
                reject(new Error(`Failed to create job: ${request.error}`));
            }
        };
    });
}

/**
 * Get a job by ID
 * @param {string} jobId
 * @returns {Promise<Object|null>}
 */
export async function getJob(jobId) {
    const db = await getDatabase();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction('jobs', 'readonly');
        const store = transaction.objectStore('jobs');
        const request = store.get(jobId);

        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Alias for getJob (for compatibility with csv-generator.js)
 * @param {string} jobId
 * @returns {Promise<Object|null>}
 */
export async function getJobById(jobId) {
    return getJob(jobId);
}

/**
 * Get all jobs, optionally filtered by status
 * @param {string|null} status - Filter by status (null for all)
 * @returns {Promise<Array>}
 */
export async function getJobs(status = null) {
    const db = await getDatabase();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction('jobs', 'readonly');
        const store = transaction.objectStore('jobs');

        let request;
        if (status) {
            const index = store.index('status');
            request = index.getAll(status);
        } else {
            request = store.getAll();
        }

        request.onsuccess = () => {
            // Sort by creation date (newest first)
            const jobs = request.result || [];
            jobs.sort((a, b) => b.createdTimestamp - a.createdTimestamp);
            resolve(jobs);
        };

        request.onerror = () => reject(request.error);
    });
}

/**
 * Alias for getJobs() with no filter
 * @returns {Promise<Array>}
 */
export async function getAllJobs() {
    return getJobs(null);
}

/**
 * Update a job
 * @param {string} jobId
 * @param {Object} updates - Fields to update
 * @returns {Promise<Object>} Updated job
 */
export async function updateJob(jobId, updates) {
    const db = await getDatabase();

    return new Promise(async (resolve, reject) => {
        try {
            // Get existing job
            const existingJob = await getJob(jobId);
            if (!existingJob) {
                reject(new Error(`Job not found: ${jobId}`));
                return;
            }

            // Merge updates
            const updatedJob = { ...existingJob, ...updates };

            const transaction = db.transaction('jobs', 'readwrite');
            const store = transaction.objectStore('jobs');
            const request = store.put(updatedJob);

            request.onsuccess = () => {
                console.log(`Job updated: ${jobId}`);
                
                // Notify listeners that job was updated
                window.dispatchEvent(new CustomEvent('job-updated', { 
                    detail: { jobId, job: updatedJob } 
                }));
                
                resolve(updatedJob);
            };

            request.onerror = () => {
                console.error('Failed to update job:', request.error);
                reject(new Error(`Failed to update job: ${request.error}`));
            };
        } catch (error) {
            reject(error);
        }
    });
}

/**
 * Delete a job
 * @param {string} jobId
 * @returns {Promise<void>}
 */
export async function deleteJob(jobId) {
    const db = await getDatabase();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction('jobs', 'readwrite');
        const store = transaction.objectStore('jobs');
        const request = store.delete(jobId);

        request.onsuccess = () => {
            console.log(`Job deleted: ${jobId}`);
            resolve();
        };

        request.onerror = () => {
            console.error('Failed to delete job:', request.error);
            reject(request.error);
        };
    });
}

/**
 * Update job status with validation
 * @param {string} jobId
 * @param {string} newStatus
 * @param {Object} additionalUpdates - Optional additional fields to update
 * @returns {Promise<Object>}
 */
export async function updateJobStatus(jobId, newStatus, additionalUpdates = {}) {
    // Validate status
    if (!Object.values(JOB_STATUS).includes(newStatus)) {
        throw new Error(`Invalid job status: ${newStatus}`);
    }

    const updates = { status: newStatus, ...additionalUpdates };

    // Set timestamps based on status
    if (newStatus === JOB_STATUS.DOWNLOADING && !additionalUpdates.startedTimestamp) {
        updates.startedTimestamp = Date.now();
    }
    if (newStatus === JOB_STATUS.COMPLETED && !additionalUpdates.completedTimestamp) {
        updates.completedTimestamp = Date.now();
        updates.availableOutputs = { hourly: true, daily: false, monthly: false };
    }

    return updateJob(jobId, updates);
}

/**
 * Mark a chunk as completed
 * @param {string} jobId
 * @param {number} chunkIndex
 * @returns {Promise<Object>}
 */
export async function markChunkCompleted(jobId, chunkIndex) {
    const job = await getJob(jobId);
    if (!job) {
        throw new Error(`Job not found: ${jobId}`);
    }

    // Add to completed chunks if not already present
    if (!job.completedChunks.includes(chunkIndex)) {
        job.completedChunks.push(chunkIndex);
        job.completedChunks.sort((a, b) => a - b);
    }

    // Remove from failed chunks if present
    job.failedChunks = job.failedChunks.filter(i => i !== chunkIndex);

    // Update current chunk
    job.currentChunk = chunkIndex + 1;

    // Check if all chunks are complete
    if (job.completedChunks.length === job.totalChunks) {
        job.status = JOB_STATUS.COMPLETED;
        job.completedTimestamp = Date.now();
        job.availableOutputs = { hourly: true, daily: false, monthly: false };
    }

    return updateJob(jobId, job);
}

/**
 * Mark a chunk as failed
 * @param {string} jobId
 * @param {number} chunkIndex
 * @param {Error} error
 * @returns {Promise<Object>}
 */
export async function markChunkFailed(jobId, chunkIndex, error) {
    const job = await getJob(jobId);
    if (!job) {
        throw new Error(`Job not found: ${jobId}`);
    }

    // Add to failed chunks if not already present
    if (!job.failedChunks.includes(chunkIndex)) {
        job.failedChunks.push(chunkIndex);
    }

    // Update job status to failed
    job.status = JOB_STATUS.FAILED;
    job.error = {
        message: error.message,
        chunkIndex,
        timestamp: Date.now(),
        details: error.stack || ''
    };

    return updateJob(jobId, job);
}

/**
 * Clear job error and prepare for retry
 * @param {string} jobId
 * @returns {Promise<Object>}
 */
export async function clearJobError(jobId) {
    const job = await getJob(jobId);
    if (!job) {
        throw new Error(`Job not found: ${jobId}`);
    }

    job.error = null;
    job.status = JOB_STATUS.DOWNLOADING;

    return updateJob(jobId, job);
}

/**
 * Update aggregation progress
 * @param {string} jobId
 * @param {Object} progressInfo - Progress information {period, percent, status, message, etc.}
 * @returns {Promise<Object>}
 */
export async function updateJobAggregationProgress(jobId, progressInfo) {
    const updates = {
        aggregationProgress: {
            period: progressInfo.period,
            percent: Math.min(100, Math.max(0, progressInfo.percent || 0)),
            status: progressInfo.status || 'computing',
            message: progressInfo.message || '',
            startedTimestamp: progressInfo.startedTimestamp || null,
            completedTimestamp: progressInfo.completedTimestamp || null,
            error: progressInfo.error || null
        }
    };

    return updateJob(jobId, updates);
}

/**
 * Mark aggregation as complete
 * @param {string} jobId
 * @param {string} period - 'daily' or 'monthly'
 * @returns {Promise<Object>}
 */
export async function markAggregationComplete(jobId, period) {
    const job = await getJob(jobId);
    if (!job) {
        throw new Error(`Job not found: ${jobId}`);
    }

    job.aggregationProgress = null;
    
    if (period === 'daily') {
        job.availableOutputs.daily = true;
    } else if (period === 'monthly') {
        job.availableOutputs.monthly = true;
    }

    return updateJob(jobId, job);
}

/**
 * Get job progress percentage
 * @param {Object} job
 * @returns {number} Progress 0-100
 */
export function getJobProgress(job) {
    if (job.totalChunks === 0) return 0;
    return Math.round((job.completedChunks.length / job.totalChunks) * 100);
}

/**
 * Get job storage age in days
 * @param {Object} job
 * @returns {number}
 */
export function getJobAgeInDays(job) {
    if (!job.completedTimestamp) return 0;
    return (Date.now() - job.completedTimestamp) / (1000 * 60 * 60 * 24);
}

/**
 * Get storage freshness indicator
 * @param {Object} job
 * @returns {{color: string, message: string}}
 */
export function getStorageFreshnessIndicator(job) {
    const ageInDays = getJobAgeInDays(job);

    if (ageInDays < 3) {
        return { color: 'green', message: '' };
    } else if (ageInDays < 7) {
        return { color: 'orange', message: 'Download soon' };
    } else {
        return { color: 'red', message: '⚠ At risk - download now' };
    }
}

/**
 * Generate unique job ID
 * @returns {string} UUID v4
 */
function generateJobId() {
    // Simple UUID v4 implementation
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

/**
 * Cancel a job
 * @param {string} jobId
 * @returns {Promise<Object>}
 */
export async function cancelJob(jobId) {
    return updateJobStatus(jobId, JOB_STATUS.CANCELLED);
}

/**
 * Retry a failed or cancelled job
 * @param {string} jobId
 * @returns {Promise<Object>}
 */
export async function retryJob(jobId) {
    const job = await getJob(jobId);
    if (!job) {
        throw new Error(`Job not found: ${jobId}`);
    }

    // Clear error
    job.error = null;
    
    // Determine next chunk to download
    // Resume from last completed chunk
    job.currentChunk = Math.max(...job.completedChunks, -1) + 1;
    
    // Update status
    job.status = JOB_STATUS.DOWNLOADING;

    return updateJob(jobId, job);
}

/**
 * Remove a job and all associated data
 * @param {string} jobId
 * @returns {Promise<void>}
 */
export async function removeJob(jobId) {
    // Import here to avoid circular dependency
    const { deleteChunksByJobId } = await import('./chunks-store.js');
    const { deleteAggregationsByJobId } = await import('./aggregations-store.js');
    
    // Delete all associated chunks
    await deleteChunksByJobId(jobId);
    
    // Delete all associated aggregations
    await deleteAggregationsByJobId(jobId);
    
    // Delete the job itself
    await deleteJob(jobId);
    
    console.log(`Job and all associated data removed: ${jobId}`);
}
