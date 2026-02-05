/**
 * opendap.js
 * OPeNDAP ASCII data fetching and parsing
 */

/**
 * Configuration for retry logic
 */
const RETRY_CONFIG = {
    maxRetries: 3,
    initialDelay: 1000,
    backoffMultiplier: 2,
    maxDelay: 8000
};

/**
 * Construct OPeNDAP ASCII request URL
 * @param {Object} params
 * @param {string} params.endpoint - Base OPeNDAP endpoint
 * @param {string} params.variable - Variable name
 * @param {number} params.timeStart - Start time index
 * @param {number} params.timeEnd - End time index
 * @param {number} params.k - Depth index
 * @param {number} params.j - Y-axis index
 * @param {number} params.i - X-axis index
 * @returns {string}
 */
function constructOPeNDAPUrl({ endpoint, variable, timeStart, timeEnd, k, j, i }) {
    return `${endpoint}.ascii?${variable}[${timeStart}:1:${timeEnd}][${k}:1:${k}][${j}:1:${j}][${i}:1:${i}]`;
}

/**
 * Parse OPeNDAP ASCII response
 * Handles varying dimensional output by extracting first index (time) and value
 * @param {string} text - Raw ASCII response text
 * @param {number} baseTimeIndex - Base time index for this chunk
 * @returns {Array<{timeIndex: number, value: number}>}
 */
function parseAsciiResponse(text, baseTimeIndex) {
    console.log('[Parser] Parsing ASCII response, base time index:', baseTimeIndex);
    
    // Split at the separator line
    const parts = text.split('---------------------------------------------');
    if (parts.length < 2) {
        console.error('[Parser] Unexpected format: no separator found');
        throw new Error('Unexpected ASCII format: no separator found');
    }
    
    const dataSection = parts[1].trim();
    const lines = dataSection.split('\n');
    
    const results = [];
    
    for (let line of lines) {
        line = line.trim();
        
        // Skip empty lines and header lines
        if (!line || !line.startsWith('[')) {
            continue;
        }
        
        // Check if this is a data line (contains comma)
        if (!line.includes(',')) {
            continue;
        }
        
        try {
            // Extract first bracket content as time index
            const firstBracketMatch = line.match(/\[(\d+)\]/);
            if (!firstBracketMatch) {
                continue;
            }
            
            const relativeTimeIndex = parseInt(firstBracketMatch[1], 10);
            
            // Extract value after the last comma
            const commaIndex = line.lastIndexOf(',');
            const valueStr = line.substring(commaIndex + 1).trim();
            const value = parseFloat(valueStr);
            
            if (isNaN(value)) {
                console.warn('[Parser] Failed to parse value from line:', line);
                continue;
            }
            
            // Calculate absolute time index
            const timeIndex = baseTimeIndex + relativeTimeIndex;
            
            results.push({ timeIndex, value });
        } catch (error) {
            console.warn('[Parser] Error parsing line:', line, error);
        }
    }
    
    console.log('[Parser] Parsed', results.length, 'data points');
    
    if (results.length === 0) {
        console.error('[Parser] No data points parsed. Response excerpt:', text.substring(0, 500));
        throw new Error('No data points parsed from response');
    }
    
    return results;
}

/**
 * Fetch data from OPeNDAP with retry logic
 * @param {string} url - OPeNDAP URL
 * @param {number} attempt - Current attempt number (for recursion)
 * @returns {Promise<string>} - Response text
 */
async function fetchWithRetry(url, attempt = 1) {
    try {
        console.log(`[OPeNDAP] Fetching (attempt ${attempt}/${RETRY_CONFIG.maxRetries + 1}):`, url);
        
        const startTime = Date.now();
        const response = await fetch(url);
        const duration = Date.now() - startTime;
        
        console.log(`[OPeNDAP] Response: ${response.status} ${response.statusText}, ${duration}ms`);
        
        // Handle non-OK responses
        if (!response.ok) {
            const shouldRetry = shouldRetryStatus(response.status);
            
            if (shouldRetry && attempt <= RETRY_CONFIG.maxRetries) {
                const delay = calculateRetryDelay(attempt);
                console.log(`[Retry] Attempt ${attempt}/${RETRY_CONFIG.maxRetries} after ${response.status}, waiting ${delay}ms`);
                await sleep(delay);
                return fetchWithRetry(url, attempt + 1);
            }
            
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const text = await response.text();
        const sizeKB = (text.length / 1024).toFixed(2);
        console.log(`[OPeNDAP] Downloaded ${sizeKB} KB in ${duration}ms`);
        
        return text;
        
    } catch (error) {
        // Network errors or fetch failures
        if (attempt <= RETRY_CONFIG.maxRetries) {
            const delay = calculateRetryDelay(attempt);
            console.log(`[Retry] Attempt ${attempt}/${RETRY_CONFIG.maxRetries} after network error, waiting ${delay}ms`);
            console.log(`[Retry] Error was:`, error.message);
            await sleep(delay);
            return fetchWithRetry(url, attempt + 1);
        }
        
        console.error('[OPeNDAP] Fetch failed after all retries:', error);
        throw error;
    }
}

/**
 * Determine if HTTP status should be retried
 * @param {number} status - HTTP status code
 * @returns {boolean}
 */
function shouldRetryStatus(status) {
    // Retry 5xx server errors and 429 rate limiting
    return status >= 500 || status === 429;
}

/**
 * Calculate retry delay with exponential backoff
 * @param {number} attempt - Current attempt number
 * @returns {number} - Delay in milliseconds
 */
function calculateRetryDelay(attempt) {
    const delay = RETRY_CONFIG.initialDelay * Math.pow(RETRY_CONFIG.backoffMultiplier, attempt - 1);
    return Math.min(delay, RETRY_CONFIG.maxDelay);
}

/**
 * Sleep utility
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise<void>}
 */
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Fetch and parse a chunk of data
 * @param {Object} params - Chunk parameters
 * @returns {Promise<Array<{timeIndex: number, value: number}>>}
 */
async function fetchChunk(params) {
    const url = constructOPeNDAPUrl(params);
    const text = await fetchWithRetry(url);
    const data = parseAsciiResponse(text, params.timeStart);
    return data;
}
