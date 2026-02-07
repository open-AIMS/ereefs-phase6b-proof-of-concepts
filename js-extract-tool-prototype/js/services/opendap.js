/**
 * OpenDAP Service
 * 
 * Handles OpenDAP request construction, fetching, and ASCII response parsing.
 * Includes retry logic with exponential backoff.
 * 
 * MULTI-DIMENSIONAL DATA HANDLING:
 * ================================
 * 
 * OpenDAP ASCII format represents N-dimensional arrays with N-1 indices per line,
 * where the last dimension is represented by comma-separated values.
 * 
 * Examples:
 * 
 * 1. 2D Grid (latitude[180][600]):
 *    latitude[180][600]
 *    [0], -8.074, -8.107, -8.139, ...     // Row 0, columns 0-599
 *    [1], -8.075, -8.108, -8.140, ...     // Row 1, columns 0-599
 * 
 * 2. 4D Data - two formats seen in practice:
 *    Format A (Grid structure): temp.temp[24][2][3][4]
 *    Format B (Simple array):   temp[3][1][3][3]
 *    
 *    Data lines are the same for both:
 *    [0][0][0], 25.43, 25.40, 25.38, 25.35    // time=0, depth=0, j=0, i=0-3
 *    [0][0][1], 25.56, 25.52, 25.49, 25.46    // time=0, depth=0, j=1, i=0-3
 *    [0][0][2], 25.67, 25.63, 25.60, 25.57    // time=0, depth=0, j=2, i=0-3
 *    [0][1][0], 24.12, 24.09, 24.07, 24.04    // time=0, depth=1, j=0, i=0-3
 *    ...
 *    [1][0][0], 25.45, 25.41, 25.39, 25.36    // time=1, depth=0, j=0, i=0-3
 * 
 * The parseDataSection() function preserves indices so multi-dimensional structure
 * can be reconstructed via reconstructMultiDimensionalArray().
 * 
 * See specs/04-data-processing.md for OpenDAP request details.
 */

import { dateToTimeIndex } from '../utils/dates.js';

/**
 * Retry configuration
 */
const RETRY_CONFIG = {
    maxRetries: 3,
    initialDelay: 1000, // 1 second
    maxDelay: 8000, // 8 seconds
    backoffMultiplier: 2
};

/**
 * Request timeout (60 seconds)
 */
const REQUEST_TIMEOUT_MS = 60000;

/**
 * Construct OpenDAP ASCII request URL
 * @param {Object} params - Request parameters
 * @param {Object} params.model - Model configuration
 * @param {string} params.startDate - Start date (ISO format)
 * @param {string} params.endDate - End date (ISO format)
 * @param {number} params.timeStartIndex - Pre-calculated start time index (optional, will be calculated from startDate if not provided)
 * @param {number} params.timeEndIndex - Pre-calculated end time index (optional, will be calculated from endDate if not provided)
 * @param {Array<string>} params.variables - Variable IDs to fetch
 * @param {Array<number>} params.depths - Depth values to fetch
 * @param {Object} params.spatialExtent - Spatial extent {iMin, iMax, jMin, jMax}
 * @returns {string} OpenDAP ASCII URL
 */
export function constructOpenDAPUrl(params) {
    const { model, startDate, endDate, timeStartIndex, timeEndIndex, variables, depths, spatialExtent } = params;
    
    // Use pre-calculated indices if provided, otherwise calculate from dates
    const timeStart = (timeStartIndex !== undefined) ? timeStartIndex : dateToTimeIndex(startDate, model.time);
    const timeEnd = (timeEndIndex !== undefined) ? timeEndIndex : dateToTimeIndex(endDate, model.time);
    
    // Get depth indices
    const depthIndices = depths.map(d => {
        const index = model.depths.values.indexOf(d);
        if (index === -1) {
            throw new Error(`Depth ${d} not found in model depths`);
        }
        return index;
    });
    
    // Build constraint strings for each variable
    const constraints = [];
    
    for (const varId of variables) {
        const variable = model.variables.find(v => v.id === varId);
        if (!variable) {
            throw new Error(`Variable ${varId} not found in model`);
        }
        
        if (variable.depthDependent) {
            // For depth-dependent variables, request each depth separately
            for (const depthIndex of depthIndices) {
                constraints.push(
                    `${varId}[${timeStart}:${timeEnd}][${depthIndex}][${spatialExtent.jMin}:${spatialExtent.jMax}][${spatialExtent.iMin}:${spatialExtent.iMax}]`
                );
            }
        } else {
            // For surface variables (no depth dimension)
            constraints.push(
                `${varId}[${timeStart}:${timeEnd}][${spatialExtent.jMin}:${spatialExtent.jMax}][${spatialExtent.iMin}:${spatialExtent.iMax}]`
            );
        }
    }
    
    // Construct final URL
    const url = `${model.opendap.endpoint}.ascii?${constraints.join(',')}`;
    
    return url;
}

/**
 * Fetch data from OpenDAP with retry logic
 * @param {string} url - OpenDAP URL
 * @param {Object} options - Fetch options
 * @returns {Promise<string>} Response text
 */
export async function fetchWithRetry(url, options = {}) {
    let attempt = 0;
    let delay = RETRY_CONFIG.initialDelay;
    let lastError;
    
    while (attempt < RETRY_CONFIG.maxRetries) {
        try {
            const response = await fetchWithTimeout(url, REQUEST_TIMEOUT_MS, options);
            return response;
        } catch (error) {
            lastError = error;
            attempt++;
            
            // Check if error is retryable
            if (!isRetryableError(error) || attempt >= RETRY_CONFIG.maxRetries) {
                throw error;
            }
            
            console.warn(
                `[OpenDAP] Request failed (attempt ${attempt}/${RETRY_CONFIG.maxRetries}), ` +
                `retrying in ${delay}ms...`,
                error.message
            );
            
            // Wait before retrying
            await sleep(delay);
            
            // Increase delay for next retry
            delay = Math.min(delay * RETRY_CONFIG.backoffMultiplier, RETRY_CONFIG.maxDelay);
        }
    }
    
    throw lastError;
}

/**
 * Fetch with timeout using AbortController
 * @param {string} url - URL to fetch
 * @param {number} timeoutMs - Timeout in milliseconds
 * @param {Object} options - Fetch options
 * @returns {Promise<string>} Response text
 */
async function fetchWithTimeout(url, timeoutMs, options = {}) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    
    try {
        const response = await fetch(url, {
            ...options,
            signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        
        if (!response.ok) {
            throw new HTTPError(`HTTP ${response.status}: ${response.statusText}`, response.status);
        }
        
        return await response.text();
        
    } catch (error) {
        clearTimeout(timeoutId);
        
        if (error.name === 'AbortError') {
            throw new TimeoutError(`Request timed out after ${timeoutMs}ms`);
        }
        
        throw error;
    }
}

/**
 * Parse OpenDAP ASCII response
 * @param {string} responseText - Raw ASCII response
 * @param {Object} params - Original request parameters
 * @returns {Object} Parsed data structure
 */
export function parseASCIIResponse(responseText, params) {
    try {
        // Split response into metadata and data sections
        const parts = responseText.split(/\n-{5,}\n/);
        
        if (parts.length < 2) {
            throw new ParseError('Invalid OpenDAP ASCII response format');
        }
        
        const dataSection = parts[1];
        
        // Parse data section
        const data = parseDataSection(dataSection, params);
        
        return data;
        
    } catch (error) {
        if (error instanceof ParseError) {
            throw error;
        }
        throw new ParseError(`Failed to parse OpenDAP response: ${error.message}`);
    }
}

/**
 * Parse the data section of OpenDAP ASCII response
 * @param {string} dataSection - Data section text
 * @param {Object} params - Request parameters
 * @returns {Object} Parsed data by variable, with proper multi-dimensional structure
 */
function parseDataSection(dataSection, params) {
    const result = {};
    
    // Split into variable blocks
    const lines = dataSection.trim().split('\n');
    
    let currentVariable = null;
    let currentDimensions = null;
    let currentData = [];
    
    for (const line of lines) {
        const trimmed = line.trim();
        
        if (!trimmed) continue;
        
        // Check if this is a variable declaration line
        // Format 1: varname.varname[dim1][dim2]... (Grid structure)
        // Format 2: varname[dim1][dim2]... (Simple array)
        // Example: temp.temp[24][1][1][1] or temp[3][1][3][3]
        const varMatch = trimmed.match(/^(\w+)(?:\.\w+)?\[([\d\[\]]+)\]$/);
        if (varMatch) {
            // Save previous variable if exists
            if (currentVariable) {
                result[currentVariable] = {
                    dimensions: currentDimensions,
                    data: currentData
                };
            }
            
            // Start new variable
            currentVariable = varMatch[1];
            // Extract dimension sizes: "24][1][1][1" -> [24, 1, 1, 1]
            currentDimensions = varMatch[2].split('][').map(d => parseInt(d));
            currentData = [];
            
            console.log(`[OpenDAP Parser] Variable ${currentVariable} with dimensions:`, currentDimensions);
            continue;
        }
        
        // Parse data line with indices preserved
        // Format: [i1][i2]...[iN], value1, value2, value3, ...
        // Example: [0][0][0], 25.432, 25.401, 25.389, ...
        const dataMatch = trimmed.match(/^((?:\[\d+\])+),\s*(.+)$/);
        if (dataMatch) {
            const indicesStr = dataMatch[1];  // "[0][0][0]"
            const valuesStr = dataMatch[2];
            
            // Extract all indices: "[0][0][0]" -> [0, 0, 0]
            const indices = indicesStr.match(/\d+/g).map(i => parseInt(i));
            
            // Parse values
            const values = valuesStr.split(',').map(v => {
                const val = v.trim();
                // Handle NaN values and fill values
                if (val === 'NaN' || val === '-99.0' || val === '') {
                    return NaN;
                }
                const parsed = parseFloat(val);
                // Handle large fill values like 1.0E35 (THREDDS fill value)
                if (isNaN(parsed) || Math.abs(parsed) > 1.0e30) {
                    return NaN;
                }
                return parsed;
            });
            
            // Store with indices preserved for proper reconstruction
            currentData.push({
                indices: indices,
                values: values
            });
        }
    }
    
    // Save last variable
    if (currentVariable) {
        result[currentVariable] = {
            dimensions: currentDimensions,
            data: currentData
        };
    }
    
    return result;
}

/**
 * Reconstruct multi-dimensional array from indexed data
 * @param {Object} variableData - Parsed variable data with dimensions and indexed data
 * @returns {Array} Multi-dimensional array properly structured
 * 
 * Example input for temp[24][2][3][4]:
 * {
 *   dimensions: [24, 2, 3, 4],
 *   data: [
 *     { indices: [0, 0, 0], values: [val0, val1, val2, val3] },
 *     { indices: [0, 0, 1], values: [val4, val5, val6, val7] },
 *     ...
 *   ]
 * }
 */
export function reconstructMultiDimensionalArray(variableData) {
    const { dimensions, data } = variableData;
    
    if (!dimensions || dimensions.length === 0) {
        throw new Error('Invalid dimensions');
    }
    
    // Create nested array structure
    function createNestedArray(dims, depth = 0) {
        if (depth >= dims.length - 1) {
            // Last dimension - will be filled with actual values
            return new Array(dims[depth]).fill(NaN);
        }
        return Array(dims[depth]).fill(null).map(() => createNestedArray(dims, depth + 1));
    }
    
    const result = createNestedArray(dimensions);
    
    // Fill in the values using the indices
    for (const entry of data) {
        const { indices, values } = entry;
        
        // Navigate to the correct position in the nested array
        let current = result;
        for (let i = 0; i < indices.length; i++) {
            current = current[indices[i]];
        }
        
        // Current should now be the final 1D array to fill
        // Copy values into it
        for (let i = 0; i < values.length && i < current.length; i++) {
            current[i] = values[i];
        }
    }
    
    return result;
}

/**
 * Transform 4D OpenDAP data into chunk storage format
 * Extracts time series for specific sites from the multi-dimensional array
 * 
 * @param {Object} parsedData - Result from parseASCIIResponse()
 * @param {Array} sites - Array of {name, i, j} objects
 * @param {Array} depthKeys - Array of depth strings (e.g., ['-9.0', '-13.0'])
 * @param {Array} timestamps - Array of ISO timestamp strings
 * @returns {Object} Chunk data structure: {varName: {depth: {siteName: [values]}}}
 * 
 * Example:
 * {
 *   temp: {
 *     '-9.0': { 'Site 1': [25.43, 25.40, 25.38], 'Site 2': [25.56, 25.54, 25.51] },
 *     '-13.0': { 'Site 1': [24.12, 24.09, 24.07], 'Site 2': [24.23, 24.21, 24.19] }
 *   }
 * }
 */
export function transformToChunkData(parsedData, sites, depthKeys, timestamps) {
    const chunkData = {};
    
    for (const [varName, varData] of Object.entries(parsedData)) {
        chunkData[varName] = {};
        
        // Reconstruct multi-dimensional array
        const multiDimArray = reconstructMultiDimensionalArray(varData);
        
        // Determine if this variable has depth dimension
        // If dimensions are [time, k, j, i], it's 4D with depth
        // If dimensions are [time, j, i], it's 3D without depth
        const hasDepth = varData.dimensions.length === 4;
        
        if (hasDepth) {
            // 4D: [time][depth][j][i]
            for (let d = 0; d < depthKeys.length; d++) {
                chunkData[varName][depthKeys[d]] = {};
                
                for (const site of sites) {
                    const timeSeries = [];
                    for (let t = 0; t < timestamps.length; t++) {
                        timeSeries.push(multiDimArray[t][d][site.j][site.i]);
                    }
                    chunkData[varName][depthKeys[d]][site.name] = timeSeries;
                }
            }
        } else {
            // 3D: [time][j][i] (non-depth-dependent variables like eta)
            // Store under a special key
            chunkData[varName]['surface'] = {};
            
            for (const site of sites) {
                const timeSeries = [];
                for (let t = 0; t < timestamps.length; t++) {
                    timeSeries.push(multiDimArray[t][site.j][site.i]);
                }
                chunkData[varName]['surface'][site.name] = timeSeries;
            }
        }
    }
    
    return chunkData;
}

/**
 * Determine if an error is retryable
 * @param {Error} error - Error object
 * @returns {boolean} True if error should trigger retry
 */
function isRetryableError(error) {
    // Network errors are retryable
    if (error.name === 'NetworkError' || error.message.includes('fetch failed')) {
        return true;
    }
    
    // Timeout errors are retryable
    if (error instanceof TimeoutError) {
        return true;
    }
    
    // HTTP errors
    if (error instanceof HTTPError) {
        // 5xx errors are retryable
        if (error.status >= 500 && error.status < 600) {
            return true;
        }
        
        // 429 (rate limit) is retryable
        if (error.status === 429) {
            return true;
        }
        
        // 4xx errors (except 429) are not retryable
        if (error.status >= 400 && error.status < 500) {
            return false;
        }
    }
    
    // Parse errors are not retryable
    if (error instanceof ParseError) {
        return false;
    }
    
    // Default: retry
    return true;
}

/**
 * Sleep for specified milliseconds
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise<void>}
 */
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Custom error classes
 */
class HTTPError extends Error {
    constructor(message, status) {
        super(message);
        this.name = 'HTTPError';
        this.status = status;
    }
}

class TimeoutError extends Error {
    constructor(message) {
        super(message);
        this.name = 'TimeoutError';
    }
}

class ParseError extends Error {
    constructor(message) {
        super(message);
        this.name = 'ParseError';
    }
}

/**
 * Fetch grid data from THREDDS (latitude, longitude, botz)
 * @param {Object} model - Model configuration
 * @param {Object} spatialExtent - Optional spatial extent to limit grid fetch
 * @returns {Promise<Object>} Grid data {lat, lon, botz}
 */
export async function fetchGridData(model, spatialExtent = null) {
    // Determine if we need the full grid or just a subset
    let constraint = '';
    if (spatialExtent) {
        constraint = `[${spatialExtent.jMin}:${spatialExtent.jMax}][${spatialExtent.iMin}:${spatialExtent.iMax}]`;
    }
    
    // Construct URLs for grid variables
    const latUrl = `${model.opendap.endpoint}.ascii?${model.grid.latVar}${constraint}`;
    const lonUrl = `${model.opendap.endpoint}.ascii?${model.grid.lonVar}${constraint}`;
    const botzUrl = `${model.opendap.endpoint}.ascii?${model.grid.botzVar}${constraint}`;
    
    console.log('[OpenDAP] Fetching grid data from THREDDS...');
    console.log('[OpenDAP] Latitude URL:', latUrl);
    console.log('[OpenDAP] Longitude URL:', lonUrl);
    console.log('[OpenDAP] Bathymetry URL:', botzUrl);
    
    try {
        // Fetch all grid variables in parallel
        console.log('[OpenDAP] Starting parallel fetch of lat, lon, botz...');
        const [latResponse, lonResponse, botzResponse] = await Promise.all([
            fetchWithRetry(latUrl),
            fetchWithRetry(lonUrl),
            fetchWithRetry(botzUrl)
        ]);
        
        console.log('[OpenDAP] All responses received, parsing...');
        console.log('[OpenDAP] Latitude response length:', latResponse.length);
        console.log('[OpenDAP] Longitude response length:', lonResponse.length);
        console.log('[OpenDAP] Bathymetry response length:', botzResponse.length);
        
        // Parse responses
        const latData = parseGridVariable(latResponse);
        console.log('[OpenDAP] Latitude grid parsed:', latData.length, 'x', latData[0]?.length);
        
        const lonData = parseGridVariable(lonResponse);
        console.log('[OpenDAP] Longitude grid parsed:', lonData.length, 'x', lonData[0]?.length);
        
        const botzData = parseGridVariable(botzResponse);
        console.log('[OpenDAP] Bathymetry grid parsed:', botzData.length, 'x', botzData[0]?.length);
        
        console.log('[OpenDAP] Grid data fetched successfully');
        
        return {
            lat: latData,
            lon: lonData,
            botz: botzData
        };
        
    } catch (error) {
        console.error('[OpenDAP] Failed to fetch grid data:', error);
        console.error('[OpenDAP] Error details:', {
            name: error.name,
            message: error.message,
            stack: error.stack
        });
        throw error;
    }
}

/**
 * Parse a grid variable from ASCII response
 * @param {string} responseText - ASCII response text
 * @returns {Array<Array<number>>} 2D array of values
 */
function parseGridVariable(responseText) {
    try {
        const parts = responseText.split(/\n-{5,}\n/);
        if (parts.length < 2) {
            console.error('[OpenDAP Parser] Invalid response format. Expected delimiter not found.');
            throw new ParseError('Invalid grid variable response - missing delimiter');
        }
        
        const dataSection = parts[1];
        const lines = dataSection.trim().split('\n');
        
        console.log(`[OpenDAP Parser] Parsing grid data, ${lines.length} lines`);
        
        const grid = [];
        let currentJ = null;
        let currentI = null;
        
        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            
            // Skip variable declaration line (e.g., "latitude[180][600]" or "latitude.latitude[600][600]")
            if (trimmed.match(/^\w+(\.\w+)?\[/)) {
                console.log('[OpenDAP Parser] Found variable declaration:', trimmed);
                continue;
            }
            
            // Parse data line with indices: [i1][i2]...[iN], value1, value2, ...
            // Examples:
            //   2D grid: [0], -10.54, -10.53, -10.52, ...
            //   4D data: [0][0][0], 25.432, 25.401, 25.389, ...
            // The last dimension is represented by the comma-separated values
            // So we match 1 or more bracket indices followed by comma and values
            const dataMatch = trimmed.match(/^(\[\d+\])+,\s*(.+)$/);
            if (dataMatch) {
                // Extract all indices from the bracket notation
                const indicesStr = dataMatch[1]; // e.g., "[0]" or "[0][0][0]"
                const valuesStr = dataMatch[2];
                
                // Parse indices
                const indices = indicesStr.match(/\d+/g).map(i => parseInt(i));
                
                // Parse values (comma-separated)
                const values = valuesStr.split(',').map(v => {
                    const val = v.trim();
                    if (val === 'NaN' || val === '-99.0' || val === '') {
                        return NaN;
                    }
                    const parsed = parseFloat(val);
                    return isNaN(parsed) ? NaN : parsed;
                });
                
                // For 2D grids (1 index), treat as simple row
                if (indices.length === 1) {
                    grid[indices[0]] = values;
                } else {
                    // For higher dimensions, we need to build a nested structure
                    // This will be handled in a future data extraction parser
                    // For now, just store in flat structure for debugging
                    if (!grid[0]) grid[0] = [];
                    grid[0].push({ indices, values });
                }
                
                currentJ = indices[0];
            }
        }
        
        // Validate grid structure
        if (grid.length === 0) {
            console.error('[OpenDAP Parser] No grid data parsed');
            throw new ParseError('No grid data found in response');
        }
        
        // Check for sparse array (missing rows)
        const nonEmptyRows = grid.filter(row => row !== undefined && row.length > 0);
        if (nonEmptyRows.length === 0) {
            console.error('[OpenDAP Parser] All rows are empty');
            throw new ParseError('All grid rows are empty');
        }
        
        console.log(`[OpenDAP Parser] Successfully parsed grid: ${grid.length} rows, ${grid[0]?.length || 0} columns`);
        
        return grid;
        
    } catch (error) {
        console.error('[OpenDAP Parser] Error parsing grid variable:', error);
        console.error('[OpenDAP Parser] Response preview:', responseText.substring(0, 500));
        throw error;
    }
}
