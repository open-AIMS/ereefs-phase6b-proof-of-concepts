/**
 * Download Manager - Orchestrates chunk downloads with retry logic
 * 
 * Features:
 * - Sequential chunk downloads (one at a time)
 * - Retry with exponential backoff
 * - Progress tracking and persistence
 * - Pause/resume on browser refresh
 * - Error handling and recovery
 */

import {constructOpenDAPUrl, parseASCIIResponse, reconstructMultiDimensionalArray} from './opendap.js';
import {calculateLinearIDWWeights} from '../utils/geometry.js';
import {getJob, markChunkCompleted, markChunkFailed, updateJob, updateJobStatus} from '../storage/jobs-store.js';
import {storeChunk} from '../storage/chunks-store.js';

/**
 * Retry configuration
 */
const MAX_RETRIES = 3;
const INITIAL_RETRY_DELAY_MS = 1000;
const MAX_RETRY_DELAY_MS = 8000;
const BACKOFF_MULTIPLIER = 2;

/**
 * Request timeout
 */
const REQUEST_TIMEOUT_MS = 60000; // 60 seconds

/**
 * Active downloads (jobId -> download state)
 */
const activeDownloads = new Map();

/**
 * Start downloading a job
 * 
 * @param {string} jobId - Job ID
 * @param {Object} model - Model configuration
 * @returns {Promise} Promise that resolves when download completes
 */
export async function startDownload(jobId, model) {
    console.log(`[DownloadManager] Starting download for job ${jobId}`);
    
    // Check if already downloading
    if (activeDownloads.has(jobId)) {
        console.warn(`[DownloadManager] Job ${jobId} is already downloading`);
        return;
    }
    
    // Get job from storage
    const job = await getJob(jobId);
    if (!job) {
        throw new Error(`Job ${jobId} not found`);
    }
    
    // Update job state to downloading
    await updateJobStatus(jobId, 'downloading', { startedTimestamp: Date.now() });
    
    // Create download state
    const downloadState = {
        jobId,
        model,
        job,
        cancelled: false,
        currentChunk: job.currentChunk || 0,
        chunkTimes: [] // Track chunk download times for estimate
    };
    
    activeDownloads.set(jobId, downloadState);
    
    try {
        // Download all chunks sequentially
        for (let i = downloadState.currentChunk; i < job.totalChunks; i++) {
            // Check if cancelled
            if (downloadState.cancelled) {
                console.log(`[DownloadManager] Download cancelled for job ${jobId}`);
                await updateJobStatus(jobId, 'cancelled');
                break;
            }
            
            const chunk = job.chunks[i];
            const chunkStartTime = Date.now();
            
            try {
                // Download chunk with retry
                console.log(`[DownloadManager] Downloading chunk ${i + 1}/${job.totalChunks} for job ${jobId}`);
                const chunkData = await downloadChunkWithRetry(chunk, model, job);
                
                // Store chunk in IndexedDB
                await storeChunk({
                    jobId: jobId,
                    chunkIndex: i,
                    timeStart: chunk.timeStart,
                    timeEnd: chunk.timeEnd,
                    spatialClusterIndex: chunk.clusterIndex,
                    data: chunkData.data,
                    timestamps: chunkData.timestamps,
                    durationMs: Date.now() - chunkStartTime
                });
                
                // Mark chunk as completed
                await markChunkCompleted(jobId, i);
                
                // Track download time
                const chunkDuration = Date.now() - chunkStartTime;
                downloadState.chunkTimes.push(chunkDuration);
                
                // Keep only last 10 chunk times for moving average
                if (downloadState.chunkTimes.length > 10) {
                    downloadState.chunkTimes.shift();
                }
                
                // Update job with recent chunk times for UI time estimate
                await updateJob(jobId, { 
                    recentChunkTimes: [...downloadState.chunkTimes],
                    currentChunk: i + 1
                });
                
                console.log(`[DownloadManager] Chunk ${i + 1}/${job.totalChunks} completed in ${Math.round(chunkDuration / 1000)}s`);
                
            } catch (error) {
                console.error(`[DownloadManager] Chunk ${i} failed for job ${jobId}:`, error);
                
                // Mark chunk as failed
                await markChunkFailed(jobId, i, error.message);
                
                // Update job state to failed
                await updateJobStatus(jobId, 'failed', {
                    error: {
                        message: error.message,
                        chunkIndex: i,
                        timestamp: Date.now(),
                        details: error.stack
                    }
                });
                
                throw error;
            }
        }
        
        // All chunks completed successfully
        console.log(`[DownloadManager] Download completed for job ${jobId}`);
        await updateJobStatus(jobId, 'completed', { completedTimestamp: Date.now() });
        
    } finally {
        // Clean up download state
        activeDownloads.delete(jobId);
    }
}

/**
 * Download a single chunk with retry logic
 * 
 * @param {Object} chunk - Chunk definition
 * @param {Object} model - Model configuration
 * @param {Object} job - Job configuration
 * @returns {Promise<Object>} Chunk data
 */
async function downloadChunkWithRetry(chunk, model, job) {
    let attempt = 0;
    let delay = INITIAL_RETRY_DELAY_MS;
    let lastError = null;
    
    while (attempt < MAX_RETRIES) {
        try {
            // Download chunk
            return await downloadChunk(chunk, model, job);
            
        } catch (error) {
            lastError = error;
            attempt++;
            
            // Check if error is retryable
            if (!isRetryable(error) || attempt >= MAX_RETRIES) {
                throw error;
            }
            
            console.warn(`[DownloadManager] Chunk ${chunk.chunkIndex} failed (attempt ${attempt}/${MAX_RETRIES}), retrying in ${delay}ms:`, error.message);
            
            // Wait before retry
            await sleep(delay);
            
            // Exponential backoff
            delay = Math.min(delay * BACKOFF_MULTIPLIER, MAX_RETRY_DELAY_MS);
        }
    }
    
    // All retries exhausted
    throw lastError;
}

/**
 * Download a single chunk
 * 
 * @param {Object} chunk - Chunk definition
 * @param {Object} model - Model configuration
 * @param {Object} job - Job configuration
 * @returns {Promise<Object>} Chunk data
 */
async function downloadChunk(chunk, model, job) {
    // Construct OpenDAP URL parameters
    const params = {
        model: model,
        startDate: chunk.timeStart,
        endDate: chunk.timeEnd,
        timeStartIndex: chunk.timeStartIndex,
        timeEndIndex: chunk.timeEndIndex,
        variables: chunk.variables,
        depths: chunk.depths,
        spatialExtent: chunk.bbox
    };
    
    // Construct OpenDAP URL
    const url = constructOpenDAPUrl(params);
    
    console.log(`[DownloadManager] Fetching chunk ${chunk.chunkIndex}: ${url.substring(0, 100)}...`);
    
    // Fetch data with timeout
    const response = await fetchWithTimeout(url, REQUEST_TIMEOUT_MS);
    const responseText = await response.text();
    
    // Parse OpenDAP ASCII response
    const parsedData = parseASCIIResponse(responseText, params);
    
    // Transform to chunk format
    return transformToChunkFormat(parsedData, chunk, job);
}

/**
 * Transform parsed OpenDAP data to chunk storage format
 * 
 * @param {Object} parsedData - Parsed OpenDAP response
 * @param {Object} chunk - Chunk definition
 * @param {Object} job - Job configuration
 * @returns {Object} Transformed chunk data
 */
function transformToChunkFormat(parsedData, chunk, job) {
    // Initialize nested structure: variable -> depth -> site -> values
    const data = {};
    
    // Generate timestamps for the chunk
    const timestamps = generateTimestamps(chunk.timeStart, chunk.timeEnd, job.temporalResolution);
    
    for (const variable of chunk.variables) {
        data[variable] = {};
        
        // Get variable data from parsed response
        const varData = parsedData[variable];
        if (!varData) {
            console.warn(`[DownloadManager] Variable ${variable} not found in response`);
            continue;
        }
        
        // Reconstruct multi-dimensional array from parsed data
        const multiDimArray = reconstructMultiDimensionalArray(varData);
        
        // Determine if this variable has depth dimension
        // If dimensions are [time, k, j, i], it's 4D with depth
        // If dimensions are [time, j, i], it's 3D without depth
        const hasDepth = varData.dimensions.length === 4;
        
        // Use actual data dimensions for time steps (more reliable than calculated)
        const actualTimeSteps = varData.dimensions[0];
        
        console.log(`[DownloadManager] Variable ${variable}: dimensions=${JSON.stringify(varData.dimensions)}, actualTimeSteps=${actualTimeSteps}, hasDepth=${hasDepth}`);
        
        if (hasDepth) {
            // 4D variable: [time][depth][j][i]
            for (let d = 0; d < chunk.depths.length; d++) {
                const depthKey = chunk.depths[d].toString();
                data[variable][depthKey] = {};
                
                // Extract values for each site in this chunk
                for (const siteIndex of chunk.sites) {
                    const site = job.sites[siteIndex];
                    data[variable][depthKey][site.name] = extractSiteTimeSeries4D(
                        multiDimArray, site, d, chunk, actualTimeSteps, job
                    );
                }
            }
        } else {
            // 3D variable: [time][j][i] (surface-only, no depth dimension)
            data[variable]['surface'] = {};
            
            for (const siteIndex of chunk.sites) {
                const site = job.sites[siteIndex];
                data[variable]['surface'][site.name] = extractSiteTimeSeries3D(
                    multiDimArray, site, chunk, actualTimeSteps, job
                );
            }
        }
    }
    
    return {
        data,
        timestamps
    };
}

/**
 * Extract time series for a site from 4D data [time][depth][j][i]
 * 
 * @param {Array} multiDimArray - Reconstructed 4D array
 * @param {Object} site - Site definition with i, j, method, weights
 * @param {number} depthIndex - Depth index within the chunk's depths
 * @param {Object} chunk - Chunk definition with bbox
 * @param {number} numTimeSteps - Number of time steps
 * @param {Object} job - Job configuration
 * @returns {Array} Time series values
 */
function extractSiteTimeSeries4D(multiDimArray, site, depthIndex, chunk, numTimeSteps, job) {
    const values = [];
    
    // Convert global grid indices to local chunk indices
    const localI = site.i - chunk.bbox.iMin;
    const localJ = site.j - chunk.bbox.jMin;
    
    console.log(`[DownloadManager] Extracting 4D: site=${site.name}, localI=${localI}, localJ=${localJ}, depthIndex=${depthIndex}, numTimeSteps=${numTimeSteps}`);
    
    for (let t = 0; t < numTimeSteps; t++) {
        // Null safety: check each level of array access
        const timeSlice = multiDimArray[t];
        if (!timeSlice) {
            console.warn(`[DownloadManager] No data for time index ${t}`);
            values.push(NaN);
            continue;
        }
        
        const depthSlice = timeSlice[depthIndex];
        if (!depthSlice) {
            console.warn(`[DownloadManager] No data for depth index ${depthIndex} at time ${t}`);
            values.push(NaN);
            continue;
        }
        
        const value = extractValueWithInterpolation(
            depthSlice, localI, localJ, site, chunk, job
        );
        values.push(value);
    }
    
    return values;
}

/**
 * Extract time series for a site from 3D data [time][j][i]
 * 
 * @param {Array} multiDimArray - Reconstructed 3D array
 * @param {Object} site - Site definition with i, j, method, weights
 * @param {Object} chunk - Chunk definition with bbox
 * @param {number} numTimeSteps - Number of time steps
 * @param {Object} job - Job configuration
 * @returns {Array} Time series values
 */
function extractSiteTimeSeries3D(multiDimArray, site, chunk, numTimeSteps, job) {
    const values = [];
    
    // Convert global grid indices to local chunk indices
    const localI = site.i - chunk.bbox.iMin;
    const localJ = site.j - chunk.bbox.jMin;
    
    for (let t = 0; t < numTimeSteps; t++) {
        // Null safety: check array access
        const timeSlice = multiDimArray[t];
        if (!timeSlice) {
            console.warn(`[DownloadManager] No 3D data for time index ${t}`);
            values.push(NaN);
            continue;
        }
        
        const value = extractValueWithInterpolation(
            timeSlice, localI, localJ, site, chunk, job
        );
        values.push(value);
    }
    
    return values;
}

/**
 * Extract a single value with interpolation applied.
 *
 * Depending on site.method (set by classifyPoint):
 *   'bilinear'  → bilinear from 4 cell corners, falls back to IDW weighted if
 *                  any corner value is NaN
 *   'weighted'  → IDW weighted average of 6 nearest cells (ncaggregate-matching)
 *
 * @param {Array} grid2D - 2D grid slice [j][i]
 * @param {number} localI - Local i index within chunk bbox
 * @param {number} localJ - Local j index within chunk bbox
 * @param {Object} site - Site definition with method and weights
 * @param {Object} chunk - Chunk definition
 * @param {Object} job - Job configuration
 * @returns {number} Extracted/interpolated value
 */
function extractValueWithInterpolation(grid2D, localI, localJ, site, chunk, job) {
    try {
        if (site.method === 'bilinear') {
            return extractBilinearValue(grid2D, site, chunk);
        }
        // Default: weighted averaging (ncaggregate-matching)
        return extractWeightedValue(grid2D, site, chunk);
    } catch (error) {
        console.warn(`[DownloadManager] Interpolation error for site ${site.name}: ${error.message}`);
        return NaN;
    }
}

/**
 * Extract value using bilinear interpolation from the 4 corners of the
 * containing grid cell.  Falls back to IDW weighted average if any corner
 * value is NaN (e.g. land cell corner).
 *
 * @param {Array} grid2D - 2D grid slice [j][i]
 * @param {Object} site - Site with weights ({w00,w10,w01,w11}), cell, and nearestCells
 * @param {Object} chunk - Chunk definition
 * @returns {number} Interpolated value
 */
function extractBilinearValue(grid2D, site, chunk) {
    if (!site.weights || !site.cell) {
        return extractWeightedValueFromCells(grid2D, site, chunk);
    }
    
    const { i, j } = site.cell;
    const { w00, w10, w01, w11 } = site.weights;
    
    // Convert global indices to local chunk indices for 4 corners
    const li = i - chunk.bbox.iMin;
    const lj = j - chunk.bbox.jMin;
    
    // Get the 4 corner values: (i,j), (i+1,j), (i,j+1), (i+1,j+1)
    const v00 = grid2D[lj]?.[li];
    const v10 = grid2D[lj]?.[li + 1];
    const v01 = grid2D[lj + 1]?.[li];
    const v11 = grid2D[lj + 1]?.[li + 1];
    
    // If ANY corner value is NaN or missing, fall back to IDW weighted average
    if (v00 === undefined || v10 === undefined || v01 === undefined || v11 === undefined ||
        isNaN(v00) || isNaN(v10) || isNaN(v01) || isNaN(v11)) {
        return extractWeightedValueFromCells(grid2D, site, chunk);
    }
    
    // Compute bilinear interpolation
    return w00 * v00 + w10 * v10 + w01 * v01 + w11 * v11;
}

/**
 * IDW fallback for bilinear sites: computes linear IDW weights on-the-fly
 * from site.nearestCells, then performs weighted average.
 *
 * @param {Array} grid2D - 2D grid slice [j][i]
 * @param {Object} site - Site with nearestCells and lat/lon
 * @param {Object} chunk - Chunk definition
 * @returns {number} Weighted interpolated value
 */
function extractWeightedValueFromCells(grid2D, site, chunk) {
    if (!site.nearestCells || site.nearestCells.length === 0) {
        console.warn(`[DownloadManager] Site ${site.name} has no nearestCells for IDW fallback`);
        return NaN;
    }
    
    const idwWeights = calculateLinearIDWWeights(site.lat, site.lon, site.nearestCells);
    
    let weightedSum = 0;
    let weightSum = 0;
    
    for (let i = 0; i < site.nearestCells.length; i++) {
        const cell = site.nearestCells[i];
        const weight = idwWeights[i] || 0;
        
        const cellLocalI = cell.i - chunk.bbox.iMin;
        const cellLocalJ = cell.j - chunk.bbox.jMin;
        
        if (cellLocalI >= 0 && cellLocalJ >= 0 &&
            grid2D[cellLocalJ] && grid2D[cellLocalJ][cellLocalI] !== undefined) {
            const value = grid2D[cellLocalJ][cellLocalI];
            
            if (!isNaN(value)) {
                weightedSum += weight * value;
                weightSum += weight;
            }
        }
    }
    
    return weightSum > 0 ? weightedSum / weightSum : NaN;
}

/**
 * Extract weighted value from nearest wet cells using linear IDW
 * This matches ncaggregate's weighted averaging approach
 * 
 * @param {Array} grid2D - 2D grid slice [j][i]
 * @param {Object} site - Site with weights and nearestCells
 * @param {Object} chunk - Chunk definition
 * @returns {number} Weighted interpolated value
 */
function extractWeightedValue(grid2D, site, chunk) {
    // Use pre-computed linear IDW weights and nearest cells from validation
    if (!site.nearestCells || !site.weights) {
        console.warn(`[DownloadManager] Site ${site.name} missing weights/cells`);
        return NaN;
    }
    
    let weightedSum = 0;
    let weightSum = 0;
    
    for (let i = 0; i < site.nearestCells.length; i++) {
        const cell = site.nearestCells[i];
        const weight = site.weights[i] || 0;
        
        // Convert cell's global indices to local chunk indices
        const cellLocalI = cell.i - chunk.bbox.iMin;
        const cellLocalJ = cell.j - chunk.bbox.jMin;
        
        // Check if cell is within chunk bounds
        if (cellLocalI >= 0 && cellLocalJ >= 0 && 
            grid2D[cellLocalJ] && grid2D[cellLocalJ][cellLocalI] !== undefined) {
            const value = grid2D[cellLocalJ][cellLocalI];
            
            if (!isNaN(value)) {
                weightedSum += weight * value;
                weightSum += weight;
            }
        }
    }
    
    return weightSum > 0 ? weightedSum / weightSum : NaN;
}

/**
 * Generate timestamps for a time range
 * 
 * @param {string} startDate - Start date (YYYY-MM-DD)
 * @param {string} endDate - End date (YYYY-MM-DD)
 * @param {string} resolution - Temporal resolution ('hourly' or 'daily')
 * @returns {Array<string>} Array of ISO timestamp strings
 */
function generateTimestamps(startDate, endDate, resolution) {
    const timestamps = [];
    const start = new Date(startDate + 'T00:00:00+10:00');
    const end = new Date(endDate + 'T23:59:59+10:00');
    
    const current = new Date(start);
    
    if (resolution === 'hourly') {
        while (current <= end) {
            timestamps.push(current.toISOString());
            current.setHours(current.getHours() + 1);
        }
    } else {
        while (current <= end) {
            timestamps.push(current.toISOString());
            current.setDate(current.getDate() + 1);
        }
    }
    
    return timestamps;
}

/**
 * Fetch with timeout
 * 
 * @param {string} url - URL to fetch
 * @param {number} timeoutMs - Timeout in milliseconds
 * @returns {Promise<Response>} Fetch response
 */
async function fetchWithTimeout(url, timeoutMs) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    
    try {
        const response = await fetch(url, {
            signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        return response;
        
    } catch (error) {
        clearTimeout(timeoutId);
        
        if (error.name === 'AbortError') {
            throw new TimeoutError(`Request timed out after ${timeoutMs}ms`);
        }
        
        throw error;
    }
}

/**
 * Custom timeout error
 */
class TimeoutError extends Error {
    constructor(message) {
        super(message);
        this.name = 'TimeoutError';
    }
}

/**
 * Check if error is retryable
 * 
 * @param {Error} error - Error to check
 * @returns {boolean} True if retryable
 */
function isRetryable(error) {
    // Network errors are retryable
    if (error.name === 'NetworkError' || error.message.includes('fetch failed')) {
        return true;
    }
    
    // Timeout errors are retryable
    if (error.name === 'TimeoutError') {
        return true;
    }
    
    // HTTP 5xx errors are retryable
    if (error.message.includes('HTTP 5')) {
        return true;
    }
    
    // HTTP 429 (rate limit) is retryable
    if (error.message.includes('HTTP 429')) {
        return true;
    }
    
    // HTTP 4xx errors (except 429) are not retryable
    if (error.message.includes('HTTP 4')) {
        return false;
    }
    
    // Parse errors are not retryable
    if (error.name === 'ParseError') {
        return false;
    }
    
    // Default: retry
    return true;
}

/**
 * Sleep for specified duration
 * 
 * @param {number} ms - Duration in milliseconds
 * @returns {Promise} Promise that resolves after delay
 */
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Cancel a download
 * 
 * @param {string} jobId - Job ID
 */
export async function cancelDownload(jobId) {
    console.log(`[DownloadManager] Cancelling download for job ${jobId}`);
    
    const downloadState = activeDownloads.get(jobId);
    if (downloadState) {
        downloadState.cancelled = true;
    }
    
    await updateJobStatus(jobId, 'cancelled');
}

/**
 * Resume a paused/failed download
 * 
 * @param {string} jobId - Job ID
 * @param {Object} model - Model configuration
 * @returns {Promise} Promise that resolves when download completes
 */
export async function resumeDownload(jobId, model) {
    console.log(`[DownloadManager] Resuming download for job ${jobId}`);
    
    // Get job from storage
    const job = await getJob(jobId);
    if (!job) {
        throw new Error(`Job ${jobId} not found`);
    }
    
    // Update state to resuming briefly
    await updateJobStatus(jobId, 'resuming');
    
    // Start download (will pick up from currentChunk)
    await startDownload(jobId, model);
}

/**
 * Resume a job (convenience wrapper)
 * @param {string} jobId - Job ID
 * @returns {Promise<void>}
 */
export async function resumeJob(jobId) {
    // Get job to find model
    const job = await getJob(jobId);
    if (!job) {
        throw new Error(`Job ${jobId} not found`);
    }
    
    // Get model config
    const { getConfigById } = await import('./config-loader.js');
    const model = await getConfigById(job.modelId);
    if (!model) {
        throw new Error(`Model ${job.modelId} not found`);
    }
    
    return resumeDownload(jobId, model);
}

/**
 * Get estimated time remaining for active download
 * 
 * @param {string} jobId - Job ID
 * @returns {string|null} Formatted time estimate or null if not downloading
 */
export function getEstimatedTimeRemaining(jobId) {
    const downloadState = activeDownloads.get(jobId);
    if (!downloadState || downloadState.chunkTimes.length === 0) {
        return null;
    }
    
    // Calculate moving average of chunk times
    const avgDuration = downloadState.chunkTimes.reduce((sum, time) => sum + time, 0) / downloadState.chunkTimes.length;
    
    // Calculate remaining chunks
    const remainingChunks = downloadState.job.totalChunks - downloadState.currentChunk;
    
    // Estimate remaining time
    const remainingMs = remainingChunks * avgDuration;
    const remainingMinutes = Math.ceil(remainingMs / (1000 * 60));
    
    if (remainingMinutes < 1) {
        return '< 1 minute';
    }
    
    if (remainingMinutes < 60) {
        return `~${remainingMinutes} minute${remainingMinutes !== 1 ? 's' : ''}`;
    }
    
    const hours = Math.floor(remainingMinutes / 60);
    const minutes = remainingMinutes % 60;
    
    if (minutes === 0) {
        return `~${hours} hour${hours !== 1 ? 's' : ''}`;
    }
    
    return `~${hours}h ${minutes}m`;
}

/**
 * Check if a job is currently downloading
 * 
 * @param {string} jobId - Job ID
 * @returns {boolean} True if downloading
 */
export function isDownloading(jobId) {
    return activeDownloads.has(jobId);
}

/**
 * Get download progress for a job
 * 
 * @param {string} jobId - Job ID
 * @returns {Object|null} Progress info or null if not downloading
 */
export function getDownloadProgress(jobId) {
    const downloadState = activeDownloads.get(jobId);
    if (!downloadState) {
        return null;
    }
    
    const progress = (downloadState.currentChunk / downloadState.job.totalChunks) * 100;
    
    return {
        currentChunk: downloadState.currentChunk,
        totalChunks: downloadState.job.totalChunks,
        progress: Math.round(progress),
        estimatedTimeRemaining: getEstimatedTimeRemaining(jobId)
    };
}
