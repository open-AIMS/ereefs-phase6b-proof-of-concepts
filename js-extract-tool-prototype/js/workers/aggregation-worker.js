/**
 * Aggregation Web Worker
 * 
 * Performs temporal aggregation (daily/monthly) in background thread.
 * Computes statistics: mean, median, min, max, percentiles.
 */

/**
 * Message handler - receives aggregation request from main thread
 */
self.onmessage = async (e) => {
    const { jobId, period, statistics } = e.data;
    
    try {
        // Report start
        postProgress(0, 'Loading data...');
        
        // Load chunks from IndexedDB
        const chunks = await loadChunks(jobId);
        
        if (!chunks || chunks.length === 0) {
            throw new Error('No chunks found for job');
        }
        
        postProgress(10, 'Reconstructing time series...');
        
        // Reconstruct time series data
        const timeSeries = reconstructTimeSeries(chunks);
        
        postProgress(20, 'Computing aggregations...');
        
        // Compute aggregations
        const aggregated = await computeAggregations(
            timeSeries,
            period,
            statistics,
            (progress) => postProgress(20 + progress * 0.7, 'Computing aggregations...')
        );
        
        postProgress(95, 'Finalizing...');
        
        // Send result back to main thread
        self.postMessage({
            type: 'complete',
            result: aggregated
        });
        
    } catch (error) {
        self.postMessage({
            type: 'error',
            message: error.message,
            stack: error.stack
        });
    }
};

/**
 * Load chunks from IndexedDB
 * @param {string} jobId - Job identifier
 * @returns {Promise<Array>} Array of chunk objects
 */
async function loadChunks(jobId) {
    // Open database
    const db = await openDatabase();
    
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(['chunks'], 'readonly');
        const store = transaction.objectStore('chunks');
        const index = store.index('jobId');
        const request = index.getAll(jobId);
        
        request.onsuccess = () => {
            resolve(request.result);
        };
        
        request.onerror = () => {
            reject(new Error('Failed to load chunks from IndexedDB'));
        };
    });
}

/**
 * Open IndexedDB connection
 * @returns {Promise<IDBDatabase>}
 */
function openDatabase() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('ereefsExtractor', 1);
        
        request.onsuccess = () => {
            resolve(request.result);
        };
        
        request.onerror = () => {
            reject(new Error('Failed to open IndexedDB'));
        };
    });
}

/**
 * Reconstruct time series from chunks
 * @param {Array} chunks - Array of chunk objects
 * @returns {Object} Nested structure: variable -> depth -> site -> [{timestamp, value}]
 */
function reconstructTimeSeries(chunks) {
    const timeSeries = {};
    
    // Sort chunks by index to ensure time ordering
    chunks.sort((a, b) => a.chunkIndex - b.chunkIndex);
    
    for (const chunk of chunks) {
        if (!chunk.data || !chunk.timestamps) continue;
        
        // Iterate through variables
        for (const [varId, varData] of Object.entries(chunk.data)) {
            if (!timeSeries[varId]) {
                timeSeries[varId] = {};
            }
            
            // Iterate through depths
            for (const [depth, depthData] of Object.entries(varData)) {
                if (!timeSeries[varId][depth]) {
                    timeSeries[varId][depth] = {};
                }
                
                // Iterate through sites
                for (const [siteName, values] of Object.entries(depthData)) {
                    if (!timeSeries[varId][depth][siteName]) {
                        timeSeries[varId][depth][siteName] = [];
                    }
                    
                    // Add timestamped values
                    for (let t = 0; t < chunk.timestamps.length; t++) {
                        timeSeries[varId][depth][siteName].push({
                            timestamp: chunk.timestamps[t],
                            value: values[t]
                        });
                    }
                }
            }
        }
    }
    
    return timeSeries;
}

/**
 * Compute aggregations for all variables, depths, and sites
 * @param {Object} timeSeries - Time series data structure
 * @param {string} period - 'daily' or 'monthly'
 * @param {Array<string>} statistics - Statistics to compute
 * @param {Function} progressCallback - Progress reporting function
 * @returns {Promise<Object>} Aggregated data structure
 */
async function computeAggregations(timeSeries, period, statistics, progressCallback) {
    const aggregated = {};
    
    // Count total combinations for progress tracking
    let totalCombinations = 0;
    for (const varId of Object.keys(timeSeries)) {
        for (const depth of Object.keys(timeSeries[varId])) {
            totalCombinations += Object.keys(timeSeries[varId][depth]).length;
        }
    }
    
    let completed = 0;
    
    // Process each variable
    for (const [varId, varData] of Object.entries(timeSeries)) {
        aggregated[varId] = {};
        
        // Process each depth
        for (const [depth, depthData] of Object.entries(varData)) {
            aggregated[varId][depth] = {};
            
            // Process each site
            for (const [siteName, dataPoints] of Object.entries(depthData)) {
                // Group data points into periods
                const periods = groupIntoPeriods(dataPoints, period);
                
                // Compute statistics for each period
                aggregated[varId][depth][siteName] = periods.map(periodData => {
                    const stats = computeStatistics(periodData.values, statistics);
                    
                    return {
                        startDateTime: periodData.startDateTime,
                        endDateTime: periodData.endDateTime,
                        ...stats
                    };
                });
                
                // Report progress
                completed++;
                progressCallback(completed / totalCombinations);
            }
        }
    }
    
    return aggregated;
}

/**
 * Group time series data into aggregation periods
 * @param {Array} dataPoints - Array of {timestamp, value}
 * @param {string} period - 'daily' or 'monthly'
 * @returns {Array} Array of {startDateTime, endDateTime, values}
 */
function groupIntoPeriods(dataPoints, period) {
    const periods = [];
    const periodMap = new Map();
    
    for (const point of dataPoints) {
        const date = new Date(point.timestamp);
        const key = getPeriodKey(date, period);
        
        if (!periodMap.has(key)) {
            const bounds = getPeriodBounds(date, period);
            periodMap.set(key, {
                startDateTime: bounds.start.toISOString(),
                endDateTime: bounds.end.toISOString(),
                values: []
            });
        }
        
        periodMap.get(key).values.push(point.value);
    }
    
    // Convert map to array and sort by start time
    return Array.from(periodMap.values()).sort((a, b) => 
        new Date(a.startDateTime) - new Date(b.startDateTime)
    );
}

/**
 * Get period key for grouping
 * @param {Date} date - Date object
 * @param {string} period - 'daily' or 'monthly'
 * @returns {string} Period key
 */
function getPeriodKey(date, period) {
    if (period === 'daily') {
        return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
    } else { // monthly
        return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    }
}

/**
 * Get period start and end bounds
 * @param {Date} date - Date within the period
 * @param {string} period - 'daily' or 'monthly'
 * @returns {Object} {start: Date, end: Date}
 */
function getPeriodBounds(date, period) {
    if (period === 'daily') {
        const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0));
        const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999));
        return { start, end };
    } else { // monthly
        const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 0, 0, 0));
        const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0, 23, 59, 59, 999));
        return { start, end };
    }
}

/**
 * Compute statistics for a set of values
 * @param {Array<number>} values - Array of numeric values
 * @param {Array<string>} statistics - Statistics to compute
 * @returns {Object} Object with statistic name as key
 */
function computeStatistics(values, statistics) {
    // Filter out NaN values
    const validValues = values.filter(v => !isNaN(v) && v !== null && v !== undefined);
    
    // If more than 5% are NaN, return all NaN
    if (validValues.length / values.length < 0.95) {
        const result = {};
        for (const stat of statistics) {
            result[stat] = NaN;
        }
        return result;
    }
    
    // If no valid values, return NaN
    if (validValues.length === 0) {
        const result = {};
        for (const stat of statistics) {
            result[stat] = NaN;
        }
        return result;
    }
    
    const result = {};
    
    // Sort values once for percentile calculations
    const sorted = [...validValues].sort((a, b) => a - b);
    
    for (const stat of statistics) {
        switch (stat) {
            case 'mean':
                result.mean = mean(validValues);
                break;
            case 'median':
                result.median = percentile(sorted, 50);
                break;
            case 'min':
                result.min = Math.min(...validValues);
                break;
            case 'max':
                result.max = Math.max(...validValues);
                break;
            case 'p5':
                result.p5 = percentile(sorted, 5);
                break;
            case 'p95':
                result.p95 = percentile(sorted, 95);
                break;
        }
    }
    
    return result;
}

/**
 * Calculate mean of values
 * @param {Array<number>} values - Array of numeric values
 * @returns {number} Mean value
 */
function mean(values) {
    return values.reduce((sum, v) => sum + v, 0) / values.length;
}

/**
 * Calculate percentile from sorted array
 * @param {Array<number>} sortedValues - Sorted array of values
 * @param {number} p - Percentile (0-100)
 * @returns {number} Percentile value
 */
function percentile(sortedValues, p) {
    if (sortedValues.length === 0) return NaN;
    if (sortedValues.length === 1) return sortedValues[0];
    
    const index = (p / 100) * (sortedValues.length - 1);
    const lower = Math.floor(index);
    const upper = Math.ceil(index);
    const weight = index - lower;
    
    return sortedValues[lower] * (1 - weight) + sortedValues[upper] * weight;
}

/**
 * Post progress update to main thread
 * @param {number} percent - Progress percentage (0-100)
 * @param {string} message - Status message
 */
function postProgress(percent, message) {
    self.postMessage({
        type: 'progress',
        percent: Math.round(percent),
        message: message
    });
}
