/**
 * CSV Parser Utility
 * 
 * Parses CSV files for site import.
 * Supports flexible column names and validates site data.
 * 
 * See specs/04-data-processing.md for site import details.
 */

/**
 * Column name mappings (case-insensitive)
 */
const COLUMN_ALIASES = {
    name: ['name', 'site', 'site_name', 'sitename', 'location'],
    lat: ['lat', 'latitude', 'y'],
    lon: ['lon', 'long', 'longitude', 'x']
};

/**
 * Parse CSV file content
 * @param {string} csvContent - Raw CSV file content
 * @returns {Array<Object>} Array of site objects
 */
export function parseCSV(csvContent) {
    const lines = csvContent.split(/\r?\n/).filter(line => line.trim().length > 0);
    
    if (lines.length < 2) {
        throw new Error('CSV must have at least a header row and one data row');
    }
    
    // Parse header
    const headerLine = lines[0];
    const headers = parseCSVLine(headerLine);
    
    // Map headers to standard field names
    const columnMap = mapColumns(headers);
    
    // Validate required columns
    validateColumns(columnMap);
    
    // Parse data rows
    const sites = [];
    const errors = [];
    
    for (let i = 1; i < lines.length; i++) {
        try {
            const values = parseCSVLine(lines[i]);
            
            if (values.length === 0 || values.every(v => v === '')) {
                continue; // Skip empty lines
            }
            
            const site = {
                name: values[columnMap.name],
                lat: parseFloat(values[columnMap.lat]),
                lon: parseFloat(values[columnMap.lon])
            };
            
            // Validate site
            const validation = validateSite(site, i + 1);
            if (!validation.valid) {
                errors.push(validation.error);
                continue;
            }
            
            sites.push(site);
            
        } catch (error) {
            errors.push(`Line ${i + 1}: ${error.message}`);
        }
    }
    
    // If there are errors but also valid sites, return both
    if (errors.length > 0) {
        console.warn('[CSV Parser] Warnings:', errors);
    }
    
    if (sites.length === 0) {
        throw new Error('No valid sites found in CSV. Errors:\n' + errors.join('\n'));
    }
    
    return {
        sites,
        warnings: errors
    };
}

/**
 * Parse a single CSV line, handling quoted fields
 * @param {string} line - CSV line
 * @returns {Array<string>} Array of field values
 */
function parseCSVLine(line) {
    const fields = [];
    let field = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        const nextChar = line[i + 1];
        
        if (char === '"') {
            if (inQuotes && nextChar === '"') {
                // Escaped quote
                field += '"';
                i++; // Skip next quote
            } else {
                // Toggle quote mode
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            // Field separator
            fields.push(field.trim());
            field = '';
        } else {
            field += char;
        }
    }
    
    // Add last field
    fields.push(field.trim());
    
    return fields;
}

/**
 * Map CSV column headers to standard field names
 * @param {Array<string>} headers - Array of header names
 * @returns {Object} Mapping of field names to column indices
 */
function mapColumns(headers) {
    const map = {};
    
    // Normalize headers to lowercase for comparison
    const normalizedHeaders = headers.map(h => h.toLowerCase().trim());
    
    // Find each required field
    for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
        const index = normalizedHeaders.findIndex(h => aliases.includes(h));
        if (index !== -1) {
            map[field] = index;
        }
    }
    
    return map;
}

/**
 * Validate that all required columns are present
 * @param {Object} columnMap - Column mapping
 * @throws {Error} If required columns are missing
 */
function validateColumns(columnMap) {
    const requiredFields = ['name', 'lat', 'lon'];
    const missing = [];
    
    for (const field of requiredFields) {
        if (!(field in columnMap)) {
            missing.push(field);
        }
    }
    
    if (missing.length > 0) {
        throw new Error(
            `Missing required columns: ${missing.join(', ')}. ` +
            `Expected one of: ${COLUMN_ALIASES[missing[0]].join(', ')}`
        );
    }
}

/**
 * Validate a single site
 * @param {Object} site - Site object
 * @param {number} lineNumber - Line number in CSV
 * @returns {Object} Validation result
 */
function validateSite(site, lineNumber) {
    // Check name
    if (!site.name || site.name.trim() === '') {
        return {
            valid: false,
            error: `Line ${lineNumber}: Site name is required`
        };
    }
    
    // Check latitude
    if (isNaN(site.lat)) {
        return {
            valid: false,
            error: `Line ${lineNumber}: Invalid latitude value for site "${site.name}"`
        };
    }
    
    if (site.lat < -90 || site.lat > 90) {
        return {
            valid: false,
            error: `Line ${lineNumber}: Latitude must be between -90 and 90 for site "${site.name}"`
        };
    }
    
    // Check longitude
    if (isNaN(site.lon)) {
        return {
            valid: false,
            error: `Line ${lineNumber}: Invalid longitude value for site "${site.name}"`
        };
    }
    
    if (site.lon < -180 || site.lon > 180) {
        return {
            valid: false,
            error: `Line ${lineNumber}: Longitude must be between -180 and 180 for site "${site.name}"`
        };
    }
    
    return { valid: true };
}

/**
 * Generate a template CSV string
 * @returns {string} Template CSV content
 */
export function generateTemplateCSV() {
    return 'name,latitude,longitude\nSite 1,-18.15,147.48\nSite 2,-19.16,146.89\n';
}

/**
 * Format sites as CSV string
 * @param {Array<Object>} sites - Array of site objects
 * @returns {string} CSV content
 */
export function sitesToCSV(sites) {
    const lines = ['name,latitude,longitude'];
    
    for (const site of sites) {
        // Escape site name if it contains comma or quotes
        let name = site.name;
        if (name.includes(',') || name.includes('"')) {
            name = '"' + name.replace(/"/g, '""') + '"';
        }
        
        lines.push(`${name},${site.lat},${site.lon}`);
    }
    
    return lines.join('\n');
}
