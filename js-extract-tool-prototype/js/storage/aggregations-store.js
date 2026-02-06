/**
 * Aggregations Store
 * 
 * Storage and retrieval of computed aggregation results.
 * Aggregations contain daily/monthly statistics computed from raw chunks.
 */

import { getDatabase, isQuotaExceededError } from './db.js';

/**
 * Store aggregation results
 * @param {Object} aggregationData
 * @returns {Promise<number>} Auto-generated aggregationId
 */
export async function storeAggregation(aggregationData) {
    const db = await getDatabase();

    const aggregation = {
        jobId: aggregationData.jobId,
        period: aggregationData.period, // 'daily' or 'monthly'
        statistics: aggregationData.statistics || ['mean'],
        
        // Computed data structure:
        // variable -> depth -> site -> [{startDateTime, endDateTime, stats...}]
        data: aggregationData.data || {},
        
        // Metadata
        computedTimestamp: Date.now(),
        computeDurationMs: aggregationData.computeDurationMs || 0
    };

    return new Promise((resolve, reject) => {
        const transaction = db.transaction('aggregations', 'readwrite');
        const store = transaction.objectStore('aggregations');
        
        // Check if aggregation already exists for this job+period
        const index = store.index('jobId_period');
        const checkRequest = index.get([aggregation.jobId, aggregation.period]);

        checkRequest.onsuccess = () => {
            if (checkRequest.result) {
                // Update existing aggregation
                const existingAggregation = checkRequest.result;
                aggregation.aggregationId = existingAggregation.aggregationId;
                
                const putRequest = store.put(aggregation);
                
                putRequest.onsuccess = () => {
                    console.log(`Aggregation updated: job=${aggregation.jobId}, period=${aggregation.period}`);
                    resolve(aggregation.aggregationId);
                };
                
                putRequest.onerror = () => {
                    console.error('Failed to update aggregation:', putRequest.error);
                    if (isQuotaExceededError(putRequest.error)) {
                        reject(new Error('Storage quota exceeded. Please remove old jobs to free up space.'));
                    } else {
                        reject(new Error(`Failed to update aggregation: ${putRequest.error}`));
                    }
                };
            } else {
                // Add new aggregation
                const addRequest = store.add(aggregation);
                
                addRequest.onsuccess = () => {
                    console.log(`Aggregation stored: job=${aggregation.jobId}, period=${aggregation.period}`);
                    resolve(addRequest.result);
                };
                
                addRequest.onerror = () => {
                    console.error('Failed to store aggregation:', addRequest.error);
                    if (isQuotaExceededError(addRequest.error)) {
                        reject(new Error('Storage quota exceeded. Please remove old jobs to free up space.'));
                    } else {
                        reject(new Error(`Failed to store aggregation: ${addRequest.error}`));
                    }
                };
            }
        };

        checkRequest.onerror = () => reject(checkRequest.error);
    });
}

/**
 * Get aggregation by job ID and period
 * @param {string} jobId
 * @param {string} period - 'daily' or 'monthly'
 * @returns {Promise<Object|null>}
 */
export async function getAggregation(jobId, period) {
    const db = await getDatabase();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction('aggregations', 'readonly');
        const store = transaction.objectStore('aggregations');
        const index = store.index('jobId_period');
        const request = index.get([jobId, period]);

        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Alias for getAggregation (for compatibility with csv-generator.js)
 * @param {string} jobId
 * @param {string} period - 'daily' or 'monthly'
 * @returns {Promise<Object|null>}
 */
export async function getAggregationByJobAndPeriod(jobId, period) {
    return getAggregation(jobId, period);
}

/**
 * Get all aggregations for a job
 * @param {string} jobId
 * @returns {Promise<Array>}
 */
export async function getAggregationsForJob(jobId) {
    const db = await getDatabase();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction('aggregations', 'readonly');
        const store = transaction.objectStore('aggregations');
        const index = store.index('jobId');
        const request = index.getAll(jobId);

        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Check if aggregation exists
 * @param {string} jobId
 * @param {string} period
 * @returns {Promise<boolean>}
 */
export async function aggregationExists(jobId, period) {
    const aggregation = await getAggregation(jobId, period);
    return aggregation !== null;
}

/**
 * Delete all aggregations for a job
 * @param {string} jobId
 * @returns {Promise<number>} Number of aggregations deleted
 */
export async function deleteAggregationsForJob(jobId) {
    const db = await getDatabase();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction('aggregations', 'readwrite');
        const store = transaction.objectStore('aggregations');
        const index = store.index('jobId');
        const request = index.getAllKeys(jobId);

        request.onsuccess = () => {
            const keys = request.result || [];
            let deletedCount = 0;

            // Delete each aggregation
            keys.forEach(key => {
                const deleteRequest = store.delete(key);
                deleteRequest.onsuccess = () => {
                    deletedCount++;
                    if (deletedCount === keys.length) {
                        console.log(`Deleted ${deletedCount} aggregations for job ${jobId}`);
                        resolve(deletedCount);
                    }
                };
            });

            if (keys.length === 0) {
                resolve(0);
            }
        };

        request.onerror = () => reject(request.error);
    });
}

/**
 * Alias for deleteAggregationsForJob
 * @param {string} jobId
 * @returns {Promise<number>} Number of aggregations deleted
 */
export async function deleteAggregationsByJobId(jobId) {
    return deleteAggregationsForJob(jobId);
}

/**
 * Get aggregated time series for a site
 * @param {string} jobId
 * @param {string} period
 * @param {string} variable
 * @param {string} depth
 * @param {string} siteName
 * @returns {Promise<Array>} Aggregated periods with statistics
 */
export async function getAggregatedSeries(jobId, period, variable, depth, siteName) {
    const aggregation = await getAggregation(jobId, period);
    
    if (!aggregation) {
        return [];
    }

    if (aggregation.data[variable] &&
        aggregation.data[variable][depth] &&
        aggregation.data[variable][depth][siteName]) {
        return aggregation.data[variable][depth][siteName];
    }

    return [];
}

/**
 * Estimate aggregation storage size
 * @param {Object} aggregation
 * @returns {number} Estimated size in bytes
 */
export function estimateAggregationSize(aggregation) {
    // Rough estimate by JSON stringifying
    return JSON.stringify(aggregation).length;
}

/**
 * Get storage statistics for job aggregations
 * @param {string} jobId
 * @returns {Promise<{aggregationCount: number, totalSize: number}>}
 */
export async function getAggregationStorageStats(jobId) {
    const aggregations = await getAggregationsForJob(jobId);

    let totalSize = 0;
    for (const aggregation of aggregations) {
        totalSize += estimateAggregationSize(aggregation);
    }

    return {
        aggregationCount: aggregations.length,
        totalSize
    };
}

/**
 * Validate aggregation period
 * @param {string} period
 * @returns {boolean}
 */
export function isValidPeriod(period) {
    return period === 'daily' || period === 'monthly';
}

/**
 * Validate statistics list
 * @param {Array<string>} statistics
 * @returns {boolean}
 */
export function isValidStatistics(statistics) {
    const validStats = ['mean', 'median', 'min', 'max', 'p5', 'p95'];
    return Array.isArray(statistics) && 
           statistics.length > 0 &&
           statistics.every(stat => validStats.includes(stat));
}
