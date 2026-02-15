/**
 * Chunk Manager - Spatial Clustering and Time Chunking
 * 
 * Decomposes large extraction requests into optimal chunks based on:
 * - Time boundaries (aligned to daily file boundaries)
 * - Spatial clusters (grouping nearby sites)
 * - Variable grouping (all variables per chunk)
 * - Depth handling (all depths per chunk)
 */

import { dateToTimeIndex } from '../utils/dates.js';
import { haversineDistance } from '../utils/geometry.js';

/**
 * Maximum time steps per chunk
 */
const MAX_TIME_STEPS_PER_CHUNK = 120;

/**
 * Spatial clustering threshold (approximate grid pixels)
 * Sites within this distance are clustered together
 */
const SPATIAL_CLUSTER_DISTANCE_KM = 50; // Roughly 100 pixels for GBR1 (~0.5km/pixel)

/**
 * Create a chunking plan for a job
 * 
 * @param {Object} job - Job configuration
 * @param {Object} model - Model configuration
 * @returns {Object} Chunking plan with time chunks and spatial clusters
 */
export function createChunkingPlan(job, model) {
    // 1. Create spatial clusters
    const spatialClusters = clusterSitesSpatially(job.sites, job.interpolation);
    
    // 2. Create time chunks (aligned to daily boundaries)
    const timeChunks = createTimeChunks(job.startDate, job.endDate, model);
    
    // 3. Calculate total chunks
    const totalChunks = timeChunks.length * spatialClusters.length;
    
    // 4. Build chunk definitions
    const chunks = [];
    let chunkIndex = 0;
    
    for (const timeChunk of timeChunks) {
        for (const spatialCluster of spatialClusters) {
            chunks.push({
                chunkIndex,
                timeStart: timeChunk.startDate,
                timeEnd: timeChunk.endDate,
                timeStartIndex: timeChunk.startIndex,
                timeEndIndex: timeChunk.endIndex,
                spatialClusterIndex: spatialCluster.clusterIndex,
                sites: spatialCluster.sites,
                bbox: spatialCluster.bbox,
                variables: job.variables,
                depths: job.depths
            });
            chunkIndex++;
        }
    }
    
    return {
        spatialClusters,
        timeChunks,
        chunks,
        totalChunks,
        estimatedDurationSeconds: estimateDownloadTime(totalChunks)
    };
}

/**
 * Cluster sites spatially based on proximity
 * 
 * Algorithm:
 * 1. Sort sites by longitude
 * 2. Group nearby sites (within threshold distance)
 * 3. For each longitude cluster, group by latitude
 * 4. Create bounding boxes for each cluster
 * 
 * @param {Array} sites - Array of site objects with lat, lon, i, j
 * @param {string} interpolation - Interpolation method ('nearest' or 'bilinear')
 * @returns {Array} Array of spatial clusters
 */
function clusterSitesSpatially(sites, interpolation) {
    if (!sites || sites.length === 0) {
        return [];
    }
    
    // Single site = single cluster
    if (sites.length === 1) {
        return [{
            clusterIndex: 0,
            sites: [0],
            bbox: createBoundingBox([sites[0]], interpolation)
        }];
    }
    
    // Sort by longitude
    const sorted = sites.map((site, index) => ({ site, originalIndex: index }))
        .sort((a, b) => a.site.lon - b.site.lon);
    
    const clusters = [];
    let currentCluster = [sorted[0]];
    
    // Group by longitude proximity
    for (let i = 1; i < sorted.length; i++) {
        const prev = sorted[i - 1].site;
        const curr = sorted[i].site;
        
        const distance = haversineDistance(prev.lat, prev.lon, curr.lat, curr.lon);
        
        if (distance <= SPATIAL_CLUSTER_DISTANCE_KM) {
            // Add to current cluster
            currentCluster.push(sorted[i]);
        } else {
            // Start new cluster
            clusters.push(currentCluster);
            currentCluster = [sorted[i]];
        }
    }
    
    // Add final cluster
    clusters.push(currentCluster);
    
    // Now sub-cluster by latitude within each longitude cluster
    const refinedClusters = [];
    
    for (const cluster of clusters) {
        if (cluster.length === 1) {
            refinedClusters.push(cluster);
            continue;
        }
        
        // Sort by latitude
        const latSorted = cluster.sort((a, b) => a.site.lat - b.site.lat);
        
        let latCluster = [latSorted[0]];
        
        for (let i = 1; i < latSorted.length; i++) {
            const prev = latSorted[i - 1].site;
            const curr = latSorted[i].site;
            
            const distance = haversineDistance(prev.lat, prev.lon, curr.lat, curr.lon);
            
            if (distance <= SPATIAL_CLUSTER_DISTANCE_KM) {
                latCluster.push(latSorted[i]);
            } else {
                refinedClusters.push(latCluster);
                latCluster = [latSorted[i]];
            }
        }
        
        refinedClusters.push(latCluster);
    }
    
    // Convert to final format with bounding boxes
    return refinedClusters.map((cluster, index) => {
        const siteObjects = cluster.map(item => item.site);
        const siteIndices = cluster.map(item => item.originalIndex);
        
        return {
            clusterIndex: index,
            sites: siteIndices,
            bbox: createBoundingBox(siteObjects, interpolation)
        };
    });
}

/**
 * Create bounding box for a set of sites.
 * Includes all 6 nearest neighbor cells for IDW weighted averaging.
 * For bilinear sites, also includes the +1 offset corners of the containing cell.
 * 
 * @param {Array} sites - Array of site objects with nearestCells
 * @param {string} interpolation - Interpolation method ('nearest' or 'bilinear')
 * @returns {Object} Bounding box with iMin, iMax, jMin, jMax
 */
function createBoundingBox(sites, interpolation) {
    if (!sites || sites.length === 0) {
        return { iMin: 0, iMax: 0, jMin: 0, jMax: 0 };
    }
    
    let iMin = Infinity;
    let iMax = -Infinity;
    let jMin = Infinity;
    let jMax = -Infinity;
    
    for (const site of sites) {
        // Include all nearest neighbor cells in bounding box (needed for IDW / fallback)
        if (site.nearestCells && site.nearestCells.length > 0) {
            for (const cell of site.nearestCells) {
                if (cell.i < iMin) iMin = cell.i;
                if (cell.i > iMax) iMax = cell.i;
                if (cell.j < jMin) jMin = cell.j;
                if (cell.j > jMax) jMax = cell.j;
            }
        } else if (site.i !== undefined && site.j !== undefined) {
            // Fallback to site's primary cell if nearestCells not available
            if (site.i < iMin) iMin = site.i;
            if (site.i > iMax) iMax = site.i;
            if (site.j < jMin) jMin = site.j;
            if (site.j > jMax) jMax = site.j;
        }
        
        // For bilinear sites, ensure the +1 corners are also within the bbox
        if (site.method === 'bilinear' && site.cell) {
            const ci = site.cell.i;
            const cj = site.cell.j;
            if (ci + 1 > iMax) iMax = ci + 1;
            if (cj + 1 > jMax) jMax = cj + 1;
        }
    }
    
    return {
        iMin: iMin,
        iMax: iMax,
        jMin: jMin,
        jMax: jMax
    };
}

/**
 * Create time chunks aligned to daily boundaries
 * 
 * @param {string} startDate - Start date (YYYY-MM-DD)
 * @param {string} endDate - End date (YYYY-MM-DD)
 * @param {Object} model - Model configuration
 * @returns {Array} Array of time chunks
 */
function createTimeChunks(startDate, endDate, model) {
    const chunks = [];
    
    // Parse dates
    const start = new Date(startDate + 'T00:00:00+10:00'); // Brisbane time
    const end = new Date(endDate + 'T23:59:59+10:00');
    
    // Calculate total days
    const totalDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
    
    // Determine chunk size based on model temporal resolution
    const hoursPerDay = 24;
    const isHourly = model.time.resolution === 'hourly';
    const timeStepsPerDay = isHourly ? hoursPerDay : 1;
    
    // Calculate days per chunk
    const daysPerChunk = Math.floor(MAX_TIME_STEPS_PER_CHUNK / timeStepsPerDay);
    
    // Create chunks
    let currentDate = new Date(start);
    
    while (currentDate <= end) {
        const chunkStart = new Date(currentDate);
        const chunkEnd = new Date(currentDate);
        // Add (daysPerChunk - 1) to get the last day of this chunk
        // e.g., for 5-day chunk starting Jan 1: Jan 1 + 4 = Jan 5 (days 1,2,3,4,5)
        chunkEnd.setDate(chunkEnd.getDate() + daysPerChunk - 1);
        
        // Clamp to user's requested end date
        const userEndDate = new Date(endDate + 'T23:59:59+10:00');
        if (chunkEnd > userEndDate) {
            // Use the user's end date, not the chunk's calculated end
            chunkEnd.setTime(userEndDate.getTime());
        }
        
        // Calculate time indices
        // For hourly data, we need full datetime to get all hours in the day
        const startDateTime = formatDate(chunkStart) + 'T00:00:00+10:00';
        let endDateTime;
        if (model.time.resolution === 'hourly') {
            // For hourly, get last hour of the day (23:00)
            endDateTime = formatDate(chunkEnd) + 'T23:00:00+10:00';
        } else {
            // For daily, use midnight of the end day
            endDateTime = formatDate(chunkEnd) + 'T00:00:00+10:00';
        }
        
        console.log(`[ChunkManager] Time calculation: resolution=${model.time.resolution}, startDateTime=${startDateTime}, endDateTime=${endDateTime}`);
        
        const startIndex = dateToTimeIndex(startDateTime, model.time);
        const endIndex = dateToTimeIndex(endDateTime, model.time);
        
        console.log(`[ChunkManager] Indices: startIndex=${startIndex}, endIndex=${endIndex}, count=${endIndex - startIndex + 1}`);
        
        chunks.push({
            startDate: formatDate(chunkStart),
            endDate: formatDate(chunkEnd),
            startIndex,
            endIndex
        });
        
        // Move to next chunk
        currentDate.setDate(currentDate.getDate() + daysPerChunk);
    }
    
    return chunks;
}

/**
 * Format date as YYYY-MM-DD
 * 
 * @param {Date} date - Date object
 * @returns {string} Formatted date string
 */
function formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    
    console.log(`[ChunkManager] formatDate: input=${date.toISOString()}, local=${year}-${month}-${day}`);
    
    return `${year}-${month}-${day}`;
}

/**
 * Estimate download time based on number of chunks
 * 
 * @param {number} totalChunks - Total number of chunks
 * @returns {number} Estimated duration in seconds
 */
function estimateDownloadTime(totalChunks) {
    const SECONDS_PER_CHUNK = 15; // Default estimate
    return totalChunks * SECONDS_PER_CHUNK;
}

/**
 * Format download time estimate for display
 * 
 * @param {number} seconds - Time in seconds
 * @returns {string} Formatted time string
 */
export function formatEstimatedTime(seconds) {
    if (seconds < 60) {
        return `~${seconds} seconds`;
    }
    
    const minutes = Math.ceil(seconds / 60);
    
    if (minutes < 60) {
        return `~${minutes} minute${minutes !== 1 ? 's' : ''}`;
    }
    
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    
    if (remainingMinutes === 0) {
        return `~${hours} hour${hours !== 1 ? 's' : ''}`;
    }
    
    return `~${hours} hour${hours !== 1 ? 's' : ''} ${remainingMinutes} minute${remainingMinutes !== 1 ? 's' : ''}`;
}
