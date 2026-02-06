/**
 * Chunks Store
 * 
 * Storage and retrieval of downloaded data chunks.
 * Chunks contain raw time series data for sites, variables, and depths.
 */

import { getDatabase, isQuotaExceededError } from './db.js';

/**
 * Store a chunk
 * @param {Object} chunkData
 * @returns {Promise<number>} Auto-generated chunkId
 */
export async function storeChunk(chunkData) {
    const db = await getDatabase();

    const chunk = {
        jobId: chunkData.jobId,
        chunkIndex: chunkData.chunkIndex,
        
        // Chunk definition
        timeStart: chunkData.timeStart,
        timeEnd: chunkData.timeEnd,
        spatialClusterIndex: chunkData.spatialClusterIndex,
        
        // Raw data structure:
        // variable -> depth -> site -> [time series values]
        data: chunkData.data || {},
        
        // Timestamps for each value
        timestamps: chunkData.timestamps || [],
        
        // Metadata
        downloadedTimestamp: Date.now(),
        durationMs: chunkData.durationMs || 0
    };

    return new Promise((resolve, reject) => {
        const transaction = db.transaction('chunks', 'readwrite');
        const store = transaction.objectStore('chunks');
        const request = store.add(chunk);

        request.onsuccess = () => {
            console.log(`Chunk stored: job=${chunk.jobId}, chunk=${chunk.chunkIndex}`);
            resolve(request.result); // Auto-generated chunkId
        };

        request.onerror = () => {
            console.error('Failed to store chunk:', request.error);
            
            if (isQuotaExceededError(request.error)) {
                reject(new Error('Storage quota exceeded. Please remove old jobs to free up space.'));
            } else {
                reject(new Error(`Failed to store chunk: ${request.error}`));
            }
        };
    });
}

/**
 * Get a specific chunk
 * @param {number} chunkId
 * @returns {Promise<Object|null>}
 */
export async function getChunk(chunkId) {
    const db = await getDatabase();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction('chunks', 'readonly');
        const store = transaction.objectStore('chunks');
        const request = store.get(chunkId);

        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Get all chunks for a job
 * @param {string} jobId
 * @returns {Promise<Array>}
 */
export async function getChunksForJob(jobId) {
    const db = await getDatabase();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction('chunks', 'readonly');
        const store = transaction.objectStore('chunks');
        const index = store.index('jobId');
        const request = index.getAll(jobId);

        request.onsuccess = () => {
            const chunks = request.result || [];
            // Sort by chunk index
            chunks.sort((a, b) => a.chunkIndex - b.chunkIndex);
            resolve(chunks);
        };

        request.onerror = () => reject(request.error);
    });
}

/**
 * Alias for getChunksForJob (for compatibility with csv-generator.js)
 * @param {string} jobId
 * @returns {Promise<Array>}
 */
export async function getChunksByJobId(jobId) {
    return getChunksForJob(jobId);
}

/**
 * Get a specific chunk by job ID and chunk index
 * @param {string} jobId
 * @param {number} chunkIndex
 * @returns {Promise<Object|null>}
 */
export async function getChunkByIndex(jobId, chunkIndex) {
    const db = await getDatabase();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction('chunks', 'readonly');
        const store = transaction.objectStore('chunks');
        const index = store.index('jobId_chunkIndex');
        const request = index.get([jobId, chunkIndex]);

        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Check if a chunk exists
 * @param {string} jobId
 * @param {number} chunkIndex
 * @returns {Promise<boolean>}
 */
export async function chunkExists(jobId, chunkIndex) {
    const chunk = await getChunkByIndex(jobId, chunkIndex);
    return chunk !== null;
}

/**
 * Delete all chunks for a job
 * @param {string} jobId
 * @returns {Promise<number>} Number of chunks deleted
 */
export async function deleteChunksForJob(jobId) {
    const db = await getDatabase();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction('chunks', 'readwrite');
        const store = transaction.objectStore('chunks');
        const index = store.index('jobId');
        const request = index.getAllKeys(jobId);

        request.onsuccess = () => {
            const keys = request.result || [];
            let deletedCount = 0;

            // Delete each chunk
            keys.forEach(key => {
                const deleteRequest = store.delete(key);
                deleteRequest.onsuccess = () => {
                    deletedCount++;
                    if (deletedCount === keys.length) {
                        console.log(`Deleted ${deletedCount} chunks for job ${jobId}`);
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
 * Alias for deleteChunksForJob
 * @param {string} jobId
 * @returns {Promise<number>} Number of chunks deleted
 */
export async function deleteChunksByJobId(jobId) {
    return deleteChunksForJob(jobId);
}

/**
 * Count chunks for a job
 * @param {string} jobId
 * @returns {Promise<number>}
 */
export async function countChunksForJob(jobId) {
    const db = await getDatabase();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction('chunks', 'readonly');
        const store = transaction.objectStore('chunks');
        const index = store.index('jobId');
        const request = index.count(jobId);

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Reconstruct full time series from chunks
 * @param {string} jobId
 * @returns {Promise<Object>} Reconstructed data structure
 */
export async function reconstructTimeSeries(jobId) {
    const chunks = await getChunksForJob(jobId);

    if (chunks.length === 0) {
        return { data: {}, timestamps: [] };
    }

    // Initialize structure from first chunk
    const reconstructed = {
        data: {},
        timestamps: []
    };

    // Merge all chunks
    for (const chunk of chunks) {
        // Merge timestamps
        reconstructed.timestamps.push(...chunk.timestamps);

        // Merge data
        for (const variable in chunk.data) {
            if (!reconstructed.data[variable]) {
                reconstructed.data[variable] = {};
            }

            for (const depth in chunk.data[variable]) {
                if (!reconstructed.data[variable][depth]) {
                    reconstructed.data[variable][depth] = {};
                }

                for (const site in chunk.data[variable][depth]) {
                    if (!reconstructed.data[variable][depth][site]) {
                        reconstructed.data[variable][depth][site] = [];
                    }

                    // Append values
                    reconstructed.data[variable][depth][site].push(
                        ...chunk.data[variable][depth][site]
                    );
                }
            }
        }
    }

    return reconstructed;
}

/**
 * Get chunk data for specific variable, depth, and site
 * @param {string} jobId
 * @param {string} variable
 * @param {string} depth
 * @param {string} siteName
 * @returns {Promise<Array>} Time series values
 */
export async function getTimeSeriesForSite(jobId, variable, depth, siteName) {
    const chunks = await getChunksForJob(jobId);

    const values = [];

    for (const chunk of chunks) {
        if (chunk.data[variable] &&
            chunk.data[variable][depth] &&
            chunk.data[variable][depth][siteName]) {
            values.push(...chunk.data[variable][depth][siteName]);
        }
    }

    return values;
}

/**
 * Get time series with timestamps for a site
 * @param {string} jobId
 * @param {string} variable
 * @param {string} depth
 * @param {string} siteName
 * @returns {Promise<Array<{timestamp: string, value: number}>>}
 */
export async function getTimeSeriesWithTimestamps(jobId, variable, depth, siteName) {
    const chunks = await getChunksForJob(jobId);

    const series = [];

    for (const chunk of chunks) {
        if (chunk.data[variable] &&
            chunk.data[variable][depth] &&
            chunk.data[variable][depth][siteName]) {
            
            const values = chunk.data[variable][depth][siteName];
            
            for (let i = 0; i < values.length; i++) {
                series.push({
                    timestamp: chunk.timestamps[i],
                    value: values[i]
                });
            }
        }
    }

    return series;
}

/**
 * Estimate chunk storage size
 * @param {Object} chunk
 * @returns {number} Estimated size in bytes
 */
export function estimateChunkSize(chunk) {
    // Rough estimate by JSON stringifying
    return JSON.stringify(chunk).length;
}

/**
 * Get storage statistics for a job
 * @param {string} jobId
 * @returns {Promise<{chunkCount: number, totalSize: number}>}
 */
export async function getJobStorageStats(jobId) {
    const chunks = await getChunksForJob(jobId);

    let totalSize = 0;
    for (const chunk of chunks) {
        totalSize += estimateChunkSize(chunk);
    }

    return {
        chunkCount: chunks.length,
        totalSize
    };
}
