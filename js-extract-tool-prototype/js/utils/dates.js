/**
 * Date and Time Utilities
 * 
 * Handles time zone conversions and time index calculations.
 * All eReefs models use Australia/Brisbane timezone (UTC+10, no DST).
 * 
 * See specs/04-data-processing.md for time handling details.
 */

/**
 * Brisbane timezone offset (UTC+10, no DST)
 */
const BRISBANE_OFFSET_HOURS = 10;
const BRISBANE_OFFSET_MS = BRISBANE_OFFSET_HOURS * 60 * 60 * 1000;

/**
 * Convert a date string to Brisbane time
 * @param {string} dateStr - Date string in ISO format (e.g., "2020-01-15")
 * @returns {Date} Date object in Brisbane timezone
 */
export function toBrisbaneTime(dateStr) {
    // Parse as Brisbane local time
    // Add timezone offset to ensure correct interpretation
    const date = new Date(dateStr + 'T00:00:00+10:00');
    return date;
}

/**
 * Calculate time index for OpenDAP request
 * @param {string} dateStr - Date string in ISO format (e.g., "2020-01-15")
 * @param {string} timeUnits - Time units string (e.g., "hours since 1990-01-01 00:00:00")
 * @param {string} resolution - Temporal resolution ('hourly' or 'daily')
 * @returns {number} Time index for OpenDAP request
 */
export function calculateTimeIndex(dateStr, timeUnits, resolution = 'hourly') {
    // Parse the base date from time units (e.g., "hours since 1990-01-01 00:00:00")
    const unitsMatch = timeUnits.match(/(\w+)\s+since\s+(.+)/);
    
    if (!unitsMatch) {
        throw new Error(`Invalid time units format: ${timeUnits}`);
    }
    
    const [, unit, baseDateStr] = unitsMatch;
    
    // Parse base date in Brisbane time
    const baseDate = new Date(baseDateStr.replace(' ', 'T') + '+10:00');
    const targetDate = toBrisbaneTime(dateStr);
    
    // Calculate difference
    const diffMs = targetDate - baseDate;
    
    // Convert to appropriate units
    switch (unit.toLowerCase()) {
        case 'hours':
            return Math.floor(diffMs / (1000 * 60 * 60));
        case 'days':
            return Math.floor(diffMs / (1000 * 60 * 60 * 24));
        case 'seconds':
            return Math.floor(diffMs / 1000);
        default:
            throw new Error(`Unsupported time unit: ${unit}`);
    }
}

/**
 * Calculate time index for OpenDAP request (legacy, calls calculateTimeIndex)
 * @param {string} dateStr - Date string in ISO format (e.g., "2020-01-15")
 * @param {Object} modelTimeConfig - Model time configuration from config
 * @returns {number} Time index for OpenDAP request
 */
export function dateToTimeIndex(dateStr, modelTimeConfig) {
    return calculateTimeIndex(dateStr, modelTimeConfig.units, modelTimeConfig.resolution);
}

/**
 * Convert time index back to date string
 * @param {number} timeIndex - Time index from model
 * @param {Object} modelTimeConfig - Model time configuration
 * @returns {string} ISO date string
 */
export function timeIndexToDate(timeIndex, modelTimeConfig) {
    const unitsMatch = modelTimeConfig.units.match(/(\w+)\s+since\s+(.+)/);
    
    if (!unitsMatch) {
        throw new Error(`Invalid time units format: ${modelTimeConfig.units}`);
    }
    
    const [, unit, baseDateStr] = unitsMatch;
    const baseDate = new Date(baseDateStr.replace(' ', 'T') + '+10:00');
    
    let offsetMs;
    switch (unit.toLowerCase()) {
        case 'hours':
            offsetMs = timeIndex * 60 * 60 * 1000;
            break;
        case 'days':
            offsetMs = timeIndex * 24 * 60 * 60 * 1000;
            break;
        case 'seconds':
            offsetMs = timeIndex * 1000;
            break;
        default:
            throw new Error(`Unsupported time unit: ${unit}`);
    }
    
    const resultDate = new Date(baseDate.getTime() + offsetMs);
    return formatDateISO(resultDate);
}

/**
 * Format a Date object as ISO date string (YYYY-MM-DD)
 * @param {Date} date - Date object
 * @returns {string} ISO date string
 */
export function formatDateISO(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/**
 * Format a Date object as ISO datetime string with Brisbane timezone
 * @param {Date} date - Date object
 * @returns {string} ISO datetime string (e.g., "2020-01-15T14:30:00+10:00")
 */
export function formatDateTimeISO(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    
    return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}+10:00`;
}

/**
 * Calculate number of days between two dates
 * @param {string} startDate - Start date (ISO format)
 * @param {string} endDate - End date (ISO format)
 * @returns {number} Number of days (inclusive)
 */
export function daysBetween(startDate, endDate) {
    const start = toBrisbaneTime(startDate);
    const end = toBrisbaneTime(endDate);
    const diffMs = end - start;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    return diffDays + 1; // Inclusive of both start and end date
}

/**
 * Add days to a date
 * @param {string} dateStr - Date string (ISO format)
 * @param {number} days - Number of days to add
 * @returns {string} New date string (ISO format)
 */
export function addDays(dateStr, days) {
    const date = toBrisbaneTime(dateStr);
    date.setDate(date.getDate() + days);
    return formatDateISO(date);
}

/**
 * Validate date is within model time range
 * @param {string} dateStr - Date string to validate
 * @param {Object} modelTimeConfig - Model time configuration
 * @returns {boolean} True if date is valid
 */
export function isDateInRange(dateStr, modelTimeConfig) {
    const date = toBrisbaneTime(dateStr);
    const startDate = toBrisbaneTime(modelTimeConfig.startDate);
    const endDate = toBrisbaneTime(modelTimeConfig.endDate);
    
    return date >= startDate && date <= endDate;
}

/**
 * Get current date in Brisbane timezone
 * @returns {string} ISO date string
 */
export function getCurrentDateBrisbane() {
    const now = new Date();
    // Adjust to Brisbane time
    const brisbaneTime = new Date(now.getTime() + now.getTimezoneOffset() * 60000 + BRISBANE_OFFSET_MS);
    return formatDateISO(brisbaneTime);
}

/**
 * Parse date from various formats
 * @param {string} dateStr - Date string in various formats
 * @returns {string} Normalized ISO date string
 */
export function parseDate(dateStr) {
    // Try to parse the date
    const date = new Date(dateStr);
    
    if (isNaN(date.getTime())) {
        throw new Error(`Invalid date: ${dateStr}`);
    }
    
    return formatDateISO(date);
}


/**
 * Format timestamp as Brisbane time for display
 * @param {number|string|Date} timestamp - Timestamp (ms since epoch, ISO string, or Date object)
 * @returns {string} Formatted datetime in Brisbane timezone (ISO 8601 with +10:00)
 */
export function formatDateTimeBrisbane(timestamp) {
    let date;
    
    if (typeof timestamp === 'number') {
        date = new Date(timestamp);
    } else if (typeof timestamp === 'string') {
        date = new Date(timestamp);
    } else if (timestamp instanceof Date) {
        date = timestamp;
    } else {
        throw new Error('Invalid timestamp type');
    }
    
    // Get UTC components
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    const hours = String(date.getUTCHours() + BRISBANE_OFFSET_HOURS).padStart(2, '0');
    const minutes = String(date.getUTCMinutes()).padStart(2, '0');
    const seconds = String(date.getUTCSeconds()).padStart(2, '0');
    
    return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}+10:00`;
}

/**
 * Format timestamp as UTC time for CSV output
 * @param {number|string|Date} timestamp - Timestamp (ms since epoch, ISO string, or Date object)
 * @returns {string} Formatted datetime in UTC (ISO 8601 with Z suffix)
 */
export function formatDateTimeUTC(timestamp) {
    let date;
    
    if (typeof timestamp === 'number') {
        date = new Date(timestamp);
    } else if (typeof timestamp === 'string') {
        date = new Date(timestamp);
    } else if (timestamp instanceof Date) {
        date = timestamp;
    } else {
        throw new Error('Invalid timestamp type');
    }
    
    return date.toISOString();
}

/**
 * Format timestamp in user's local time for display
 * @param {number|string|Date} timestamp - Timestamp (ms since epoch, ISO string, or Date object)
 * @returns {string} Formatted datetime in local time (e.g., "2026-02-06 9:27 am")
 */
export function formatDateTimeLocal(timestamp) {
    let date;
    
    if (typeof timestamp === 'number') {
        date = new Date(timestamp);
    } else if (typeof timestamp === 'string') {
        date = new Date(timestamp);
    } else if (timestamp instanceof Date) {
        date = timestamp;
    } else {
        throw new Error('Invalid timestamp type');
    }
    
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    let hours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, '0');
    
    // Convert to 12-hour format with am/pm
    const ampm = hours >= 12 ? 'pm' : 'am';
    hours = hours % 12;
    hours = hours ? hours : 12; // 0 should be 12
    
    return `${year}-${month}-${day} ${hours}:${minutes} ${ampm}`;
}

/**
 * Format duration between two timestamps
 * @param {number} startTimestamp - Start time (ms since epoch)
 * @param {number} endTimestamp - End time (ms since epoch)
 * @returns {string} Formatted duration (e.g., "2h 15m 30s", "45m 12s", "23s")
 */
export function formatDuration(startTimestamp, endTimestamp) {
    const durationMs = endTimestamp - startTimestamp;
    const totalSeconds = Math.floor(durationMs / 1000);
    
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    
    const parts = [];
    if (hours > 0) {
        parts.push(`${hours}h`);
    }
    if (minutes > 0 || hours > 0) {
        parts.push(`${minutes}m`);
    }
    parts.push(`${seconds}s`);
    
    return parts.join(' ');
}