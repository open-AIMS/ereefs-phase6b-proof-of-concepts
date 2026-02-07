/**
 * CSV Generator Service
 * 
 * Generates CSV and metadata files from completed extraction jobs.
 * Supports native temporal resolution and aggregated outputs.
 */

import { getJobById } from '../storage/jobs-store.js';
import { getChunksByJobId } from '../storage/chunks-store.js';
import { getAggregationByJobAndPeriod } from '../storage/aggregations-store.js';
import { getConfigById } from './config-loader.js';
import { formatDateTimeBrisbane, formatDateTimeUTC, formatDateTimeBrisbaneNoSeconds } from '../utils/dates.js';

/**
 * Generate CSV file for download (native resolution)
 * @param {string} jobId - Job identifier
 * @returns {Promise<Blob>} CSV blob ready for download
 */
export async function generateNativeCSV(jobId) {
    const job = await getJobById(jobId);
    if (!job) {
        throw new Error(`Job ${jobId} not found`);
    }
    
    const chunks = await getChunksByJobId(jobId);
    if (!chunks || chunks.length === 0) {
        throw new Error(`No chunks found for job ${jobId}`);
    }
    
    const model = await getConfigById(job.modelId);
    
    // Build CSV header with minimal provenance
    let csv = '# eReefs Data Extraction\n';
    csv += `# Model: ${job.modelId}\n`;
    csv += `# Extracted: ${formatDateTimeBrisbane(Date.now())}\n`;
    csv += '# Full metadata: download separately from extraction tool\n';
    
    // Column headers (native resolution)
    csv += 'datetime,variable,depth,site_name,latitude,longitude,value,distance_km,interpolation\n';
    
    // Reconstruct time series from chunks
    const timeSeries = reconstructTimeSeries(chunks, job);
    
    // Generate rows
    for (const row of timeSeries) {
        csv += formatNativeRow(row);
    }
    
    return new Blob([csv], { type: 'text/csv' });
}

/**
 * Generate aggregated CSV file for download
 * @param {string} jobId - Job identifier
 * @param {string} period - Aggregation period ('daily' or 'monthly')
 * @returns {Promise<Blob>} CSV blob ready for download
 */
export async function generateAggregatedCSV(jobId, period) {
    const job = await getJobById(jobId);
    if (!job) {
        throw new Error(`Job ${jobId} not found`);
    }
    
    const aggregation = await getAggregationByJobAndPeriod(jobId, period);
    if (!aggregation) {
        throw new Error(`No ${period} aggregation found for job ${jobId}`);
    }
    
    // Build CSV header
    let csv = '# eReefs Data Extraction (Aggregated)\n';
    csv += `# Model: ${job.modelId}\n`;
    csv += `# Period: ${period}\n`;
    csv += `# Extracted: ${formatDateTimeBrisbane(Date.now())}\n`;
    csv += '# Full metadata: download separately from extraction tool\n';
    
    // Column headers (aggregated - dynamic based on selected statistics)
    const statsColumns = aggregation.statistics.join(',');
    csv += `start_datetime,end_datetime,variable,depth,site_name,latitude,longitude,${statsColumns},distance_km,interpolation\n`;
    
    // Generate rows from aggregation data
    for (const row of flattenAggregationData(aggregation, job)) {
        csv += formatAggregatedRow(row, aggregation.statistics);
    }
    
    return new Blob([csv], { type: 'text/csv' });
}

/**
 * Generate metadata JSON file
 * @param {string} jobId - Job identifier
 * @returns {Promise<Blob>} JSON blob ready for download
 */
export async function generateMetadataJSON(jobId) {
    const job = await getJobById(jobId);
    if (!job) {
        throw new Error(`Job ${jobId} not found`);
    }
    
    const model = await getConfigById(job.modelId);
    const chunks = await getChunksByJobId(jobId);
    
    // Estimate CSV size (rough approximation)
    const rowCount = estimateRowCount(job, chunks);
    const avgRowSize = 80; // bytes per row (approximate)
    const estimatedSizeMB = (rowCount * avgRowSize) / (1024 * 1024);
    
    const metadata = {
        extraction: {
            tool: 'eReefs Data Extraction Tool',
            version: '1.0.0',
            timestamp: formatDateTimeBrisbane(job.completedTimestamp || Date.now()),
            jobTitle: job.title || 'Untitled Extraction'
        },
        model: {
            id: model.id,
            name: model.name,
            description: model.description || '',
            resolution: model.resolution || 'Variable',
            source: model.opendap.endpoint
        },
        parameters: {
            sites: job.sites.map(site => {
                const siteInfo = {
                    name: site.name,
                    latitude: parseFloat(site.lat.toFixed(6)),
                    longitude: parseFloat(site.lon.toFixed(6)),
                    distanceKm: parseFloat((site.distanceKm || 0).toFixed(2)),
                    interpolationMethod: site.method || 'nearest'
                };
                
                // Add grid indices for inside sites
                if (site.method === 'nearest' || site.method === 'bilinear') {
                    siteInfo.gridIndices = {
                        i: site.i,
                        j: site.j
                    };
                }
                
                // Add contributing cells for extrapolated sites
                if (site.method === 'idw' && site.nearestCells) {
                    siteInfo.contributingCells = site.nearestCells.map(cell => ({
                        i: cell.i,
                        j: cell.j,
                        weight: parseFloat(cell.weight.toFixed(4))
                    }));
                    siteInfo.warning = `Extrapolated from ${site.nearestCells.length} nearby cells`;
                }
                
                return siteInfo;
            }),
            variables: job.variables.map(varId => {
                const varConfig = model.variables.find(v => v.id === varId);
                return {
                    id: varId,
                    name: varConfig?.name || varId,
                    units: varConfig?.units || '',
                    depthDependent: varConfig?.depthDependent || false
                };
            }),
            depths: job.depths.map(d => parseFloat(d.toFixed(2))),
            dateRange: {
                start: job.startDate,
                end: job.endDate
            },
            temporalResolution: job.temporalResolution || 'hourly',
            interpolation: job.interpolation || 'nearest',
            extrapolationEnabled: job.extrapolationEnabled !== false
        },
        aggregation: {
            enabled: false,
            period: null,
            statistics: null
        },
        licence: {
            name: 'Creative Commons Attribution 4.0',
            url: 'http://creativecommons.org/licenses/by/4.0/',
            text: 'This work is licensed under CC BY 4.0. You are free to share and adapt with attribution.'
        },
        conventions: {
            nanRepresentation: 'empty cell',
            timezone: 'Australia/Brisbane (UTC+10, no DST) - format: YYYY-MM-DDTHH:MM (no seconds, no timezone suffix)',
            depthConvention: 'negative values indicate depth below surface (e.g., -10 = 10m deep)',
            csvFormat: 'long format (tidy data)',
            numericPrecision: {
                coordinates: '6 decimal places',
                depth: '2 decimal places',
                values: '6 significant figures',
                distance: '2 decimal places'
            }
        },
        processing: {
            downloadTimestamp: formatDateTimeBrisbane(job.completedTimestamp || Date.now()),
            totalChunks: chunks.length,
            totalRows: rowCount,
            estimatedSizeMB: parseFloat(estimatedSizeMB.toFixed(2))
        }
    };
    
    return new Blob([JSON.stringify(metadata, null, 2)], { type: 'application/json' });
}

/**
 * Reconstruct full time series from chunks
 * @param {Array} chunks - Array of chunk objects
 * @param {Object} job - Job configuration
 * @returns {Array} Flattened array of {datetime, variable, depth, site, value}
 */
function reconstructTimeSeries(chunks, job) {
    const rows = [];
    
    // Sort chunks by time order
    chunks.sort((a, b) => a.chunkIndex - b.chunkIndex);
    
    for (const chunk of chunks) {
        if (!chunk.data) continue;
        
        // Iterate through variables
        for (const varId of Object.keys(chunk.data)) {
            const varData = chunk.data[varId];
            
            // Iterate through depths (or single depth for 2D variables)
            for (const depth of Object.keys(varData)) {
                const depthData = varData[depth];
                
                // Iterate through sites
                for (const siteName of Object.keys(depthData)) {
                    const values = depthData[siteName];
                    const site = job.sites.find(s => s.name === siteName);
                    
                    if (!site) continue;
                    
                    // Iterate through timestamps
                    for (let t = 0; t < chunk.timestamps.length; t++) {
                        rows.push({
                            datetime: chunk.timestamps[t],
                            variable: varId,
                            depth: depth === 'surface' ? '' : depth,
                            siteName: siteName,
                            latitude: site.lat,
                            longitude: site.lon,
                            value: values[t],
                            distanceKm: site.distanceKm || 0,
                            interpolation: site.method || 'nearest'
                        });
                    }
                }
            }
        }
    }
    
    return rows;
}

/**
 * Flatten aggregation data into rows
 * @param {Object} aggregation - Aggregation object from store
 * @param {Object} job - Job configuration
 * @returns {Array} Flattened array of aggregated rows
 */
function flattenAggregationData(aggregation, job) {
    const rows = [];
    const data = aggregation.data;
    
    for (const varId of Object.keys(data)) {
        const varData = data[varId];
        
        for (const depth of Object.keys(varData)) {
            const depthData = varData[depth];
            
            for (const siteName of Object.keys(depthData)) {
                const periods = depthData[siteName];
                const site = job.sites.find(s => s.name === siteName);
                
                if (!site) continue;
                
                for (const period of periods) {
                    rows.push({
                        startDatetime: period.startDateTime,
                        endDatetime: period.endDateTime,
                        variable: varId,
                        depth: depth === 'surface' ? '' : depth,
                        siteName: siteName,
                        latitude: site.lat,
                        longitude: site.lon,
                        stats: period,
                        distanceKm: site.distanceKm || 0,
                        interpolation: site.method || 'nearest'
                    });
                }
            }
        }
    }
    
    return rows;
}

/**
 * Format native resolution row as CSV line
 * @param {Object} row - Row data
 * @returns {string} CSV line with newline
 */
function formatNativeRow(row) {
    const parts = [
        formatDateTimeBrisbaneNoSeconds(row.datetime),
        row.variable,
        row.depth,
        escapeCsvField(row.siteName),
        row.latitude.toFixed(6),
        row.longitude.toFixed(6),
        formatValue(row.value),
        row.distanceKm.toFixed(2),
        row.interpolation
    ];
    
    return parts.join(',') + '\n';
}

/**
 * Format aggregated row as CSV line
 * @param {Object} row - Row data
 * @param {Array<string>} statistics - Statistics to include
 * @returns {string} CSV line with newline
 */
function formatAggregatedRow(row, statistics) {
    const parts = [
        formatDateTimeUTC(row.startDatetime),
        formatDateTimeUTC(row.endDatetime),
        row.variable,
        row.depth,
        escapeCsvField(row.siteName),
        row.latitude.toFixed(6),
        row.longitude.toFixed(6)
    ];
    
    // Add statistic values in order
    for (const stat of statistics) {
        parts.push(formatValue(row.stats[stat]));
    }
    
    parts.push(row.distanceKm.toFixed(2));
    parts.push(row.interpolation);
    
    return parts.join(',') + '\n';
}

/**
 * Format numeric value with precision or empty for NaN
 * @param {number} value - Numeric value
 * @returns {string} Formatted value or empty string
 */
function formatValue(value) {
    if (value === null || value === undefined || isNaN(value)) {
        return '';
    }
    
    // 6 significant figures
    return Number(value.toPrecision(6)).toString();
}

/**
 * Escape CSV field (add quotes if contains comma or quotes)
 * @param {string} field - Field value
 * @returns {string} Escaped field
 */
function escapeCsvField(field) {
    if (field.includes(',') || field.includes('"') || field.includes('\n')) {
        return '"' + field.replace(/"/g, '""') + '"';
    }
    return field;
}

/**
 * Estimate total row count for metadata
 * @param {Object} job - Job configuration
 * @param {Array} chunks - Array of chunks
 * @returns {number} Estimated row count
 */
function estimateRowCount(job, chunks) {
    let totalTimeSteps = 0;
    for (const chunk of chunks) {
        totalTimeSteps += chunk.timestamps?.length || 0;
    }
    
    const siteCount = job.sites.length;
    const variableCount = job.variables.length;
    const depthCount = job.depths.length || 1;
    
    return totalTimeSteps * siteCount * variableCount * depthCount;
}

/**
 * Trigger browser download of a blob
 * @param {Blob} blob - Data blob
 * @param {string} filename - Filename for download
 */
export function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

/**
 * Generate filename for CSV download
 * @param {Object} job - Job configuration
 * @param {string} period - 'native', 'daily', or 'monthly'
 * @returns {string} Filename
 */
export function generateFilename(job, period = 'native') {
    const modelPrefix = job.modelId.split('_')[0]; // e.g., 'gbr1' from 'gbr1_hydro_v2'
    const varNames = job.variables.join('-');
    const dateStart = job.startDate.replace(/-/g, '');
    const dateEnd = job.endDate.replace(/-/g, '');
    
    if (period === 'native') {
        return `${modelPrefix}_${varNames}_${dateStart}-${dateEnd}.csv`;
    } else {
        return `${modelPrefix}_${varNames}_${dateStart}-${dateEnd}_${period}.csv`;
    }
}

/**
 * Download native resolution CSV
 * @param {string} jobId - Job identifier
 */
export async function downloadNativeCSV(jobId) {
    const job = await getJobById(jobId);
    const blob = await generateNativeCSV(jobId);
    const filename = generateFilename(job, 'native');
    triggerDownload(blob, filename);
}

/**
 * Download aggregated CSV
 * @param {string} jobId - Job identifier
 * @param {string} period - 'daily' or 'monthly'
 */
export async function downloadAggregatedCSV(jobId, period) {
    const job = await getJobById(jobId);
    const blob = await generateAggregatedCSV(jobId, period);
    const filename = generateFilename(job, period);
    triggerDownload(blob, filename);
}

/**
 * Download metadata JSON
 * @param {string} jobId - Job identifier
 */
export async function downloadMetadata(jobId) {
    const job = await getJobById(jobId);
    const blob = await generateMetadataJSON(jobId);
    const filename = generateFilename(job, 'native').replace('.csv', '_metadata.json');
    triggerDownload(blob, filename);
}
