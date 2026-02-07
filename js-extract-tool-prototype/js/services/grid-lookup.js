/**
 * Grid Lookup Service
 * 
 * Handles spatial lookup using KD-tree index for efficient nearest-neighbor search.
 * Classifies points as inside, extrapolate, or outside model domain.
 * 
 * See specs/04-data-processing.md for grid lookup details.
 * 
 * Note: This implementation uses a simple array-based approach.
 * In production, integrate kdbush library from CDN for better performance.
 */

import { haversineDistance, pointInCell, calculateBilinearWeights, calculateIDWWeights, distanceInPixels } from '../utils/geometry.js';
import { fetchGridData } from './opendap.js';

// Re-export fetchGridData for convenience
export { fetchGridData };

/**
 * Default land bathymetry value
 */
const LAND_VALUE = -99.0;

/**
 * Default maximum extrapolation distance in kilometers (if not specified in model config)
 * This is used as a fallback if model configuration doesn't specify maxDistanceKm
 */
const DEFAULT_MAX_EXTRAPOLATION_KM = 5.0;

/**
 * GridLookup class for spatial point classification
 */
export class GridLookup {
    constructor(latGrid, lonGrid, botzGrid, options = {}) {
        // Validate inputs
        if (!latGrid || !lonGrid || !botzGrid) {
            throw new Error('Grid data is required: latGrid, lonGrid, and botzGrid must be provided');
        }
        
        if (!Array.isArray(latGrid) || latGrid.length === 0) {
            throw new Error(`Invalid latGrid: expected non-empty array, got ${typeof latGrid}`);
        }
        
        if (!Array.isArray(latGrid[0]) || latGrid[0].length === 0) {
            throw new Error(`Invalid latGrid structure: first row is ${typeof latGrid[0]}`);
        }
        
        if (!Array.isArray(lonGrid) || lonGrid.length === 0) {
            throw new Error(`Invalid lonGrid: expected non-empty array, got ${typeof lonGrid}`);
        }
        
        if (!Array.isArray(botzGrid) || botzGrid.length === 0) {
            throw new Error(`Invalid botzGrid: expected non-empty array, got ${typeof botzGrid}`);
        }
        
        console.log(`[Grid Lookup] Initializing with grid dimensions: ${latGrid.length} x ${latGrid[0].length}`);
        
        this.latGrid = latGrid;
        this.lonGrid = lonGrid;
        this.botzGrid = botzGrid;
        this.landValue = options.landValue || LAND_VALUE;
        this.maxExtrapolationKm = options.maxExtrapolationKm || DEFAULT_MAX_EXTRAPOLATION_KM;
        
        console.log(`[Grid Lookup] Extrapolation distance: ${this.maxExtrapolationKm} km`);
        
        // Build index of wet cells
        this.wetCells = [];
        this.buildWetCellsIndex();
        
        console.log(`[Grid Lookup] Indexed ${this.wetCells.length} wet cells`);
    }
    
    /**
     * Build index of wet cells (where botz !== -99.0 and not NaN)
     */
    buildWetCellsIndex() {
        const rows = this.latGrid.length;
        const cols = this.latGrid[0].length;
        
        for (let j = 0; j < rows - 1; j++) {
            for (let i = 0; i < cols - 1; i++) {
                const lat = this.latGrid[j][i];
                const lon = this.lonGrid[j][i];
                const botz = this.botzGrid[j][i];
                
                // Skip cells outside grid (NaN) or on land (botz = -99.0)
                if (isNaN(lat) || isNaN(lon) || botz === this.landValue || isNaN(botz)) {
                    continue;
                }
                
                // Get cell corners
                const corners = this.getCellCorners(i, j);
                
                this.wetCells.push({
                    i,
                    j,
                    lat,
                    lon,
                    botz,
                    corners
                });
            }
        }
    }
    
    /**
     * Get corners of a grid cell
     * @param {number} i - Cell i index
     * @param {number} j - Cell j index
     * @returns {Object} Cell corners {c00, c10, c01, c11}
     */
    getCellCorners(i, j) {
        return {
            c00: { lat: this.latGrid[j][i], lon: this.lonGrid[j][i] },
            c10: { lat: this.latGrid[j][i + 1], lon: this.lonGrid[j][i + 1] },
            c01: { lat: this.latGrid[j + 1][i], lon: this.lonGrid[j + 1][i] },
            c11: { lat: this.latGrid[j + 1][i + 1], lon: this.lonGrid[j + 1][i + 1] }
        };
    }
    
    /**
     * Find nearest wet cells to a point
     * @param {number} lat - Point latitude
     * @param {number} lon - Point longitude
     * @param {number} count - Number of neighbors to return
     * @returns {Array<Object>} Array of nearest cells with distances
     */
    findNearestWetCells(lat, lon, count = 4) {
        if (this.wetCells.length === 0) {
            return [];
        }
        
        // Calculate distances to all wet cells
        const cellsWithDistance = this.wetCells.map(cell => ({
            ...cell,
            distance: haversineDistance(lat, lon, cell.lat, cell.lon)
        }));
        
        // Sort by distance and return top N
        cellsWithDistance.sort((a, b) => a.distance - b.distance);
        
        return cellsWithDistance.slice(0, count);
    }
    
    /**
     * Find the grid cell that contains a point (if any)
     * @param {number} lat - Point latitude
     * @param {number} lon - Point longitude
     * @returns {Object|null} Cell {i, j} or null if not found
     */
    findContainingCell(lat, lon) {
        const rows = this.latGrid.length;
        const cols = this.latGrid[0].length;
        
        // First, find approximate cell using grid structure
        // This is a simple linear search - could be optimized with spatial index
        for (let j = 0; j < rows - 1; j++) {
            for (let i = 0; i < cols - 1; i++) {
                const corners = this.getCellCorners(i, j);
                
                if (pointInCell(lat, lon, corners)) {
                    return { i, j, corners };
                }
            }
        }
        
        return null;
    }
    
    /**
     * Classify a point as inside, extrapolate, or outside
     * @param {number} lat - Point latitude
     * @param {number} lon - Point longitude
     * @param {Array<number>} requestedDepths - Depths requested by user
     * @param {string} interpolation - Interpolation method ('nearest' or 'bilinear')
     * @returns {Object} Classification result
     */
    classifyPoint(lat, lon, requestedDepths = [], interpolation = 'nearest') {
        const maxExtrapolationKm = this.maxExtrapolationKm;
        
        // Find nearest wet cells
        const nearest = this.findNearestWetCells(lat, lon, 10);
        
        if (nearest.length === 0) {
            return {
                type: 'outside',
                reason: 'No wet cells found in grid'
            };
        }
        
        const closestWetCell = nearest[0];
        
        // Check if point is inside ANY of the nearby wet cells
        // Not just the closest one - cell centers don't perfectly represent containment
        for (const cell of nearest) {
            if (pointInCell(lat, lon, cell.corners)) {
                // Point is inside this wet cell
                
                // Validate requested depths against botz
                // botz is positive (seafloor depth), requested depths are negative
                const maxValidDepth = cell.botz;
                const depthWarnings = requestedDepths
                    .filter(d => Math.abs(d) > maxValidDepth)
                    .map(d => `Depth ${d}m exceeds seafloor (${cell.botz}m)`);
                
                return {
                    type: 'inside',
                    cell: { i: cell.i, j: cell.j },
                    botz: cell.botz,
                    weights: calculateBilinearWeights(lat, lon, cell.corners),
                    method: interpolation,
                    distanceKm: cell.distance,
                    depthWarnings
                };
            }
        }
        
        // Point is not inside any wet cell
        // Check if it's close enough for extrapolation
        const distKm = closestWetCell.distance;
        
        if (distKm <= maxExtrapolationKm) {
            // Close enough for extrapolation using IDW
            return {
                type: 'extrapolate',
                nearestCells: nearest.slice(0, 4),
                weights: calculateIDWWeights(lat, lon, nearest.slice(0, 4)),
                method: 'idw',
                distanceKm: distKm,
                botz: closestWetCell.botz,
                warning: `Site is ${distKm.toFixed(2)} km from nearest wet cell (extrapolation will be used)`
            };
        }
        
        // Point is too far from wet cells
        return {
            type: 'outside',
            distanceKm: distKm,
            reason: `Point is ${distKm.toFixed(2)} km from nearest wet cell (max: ${maxExtrapolationKm} km)`
        };
    }
}

/**
 * Create GridLookup instance from model configuration
 * @param {Object} model - Model configuration
 * @returns {Promise<GridLookup>} GridLookup instance
 */
export async function createGridLookup(model) {
    console.log('[Grid Lookup] Loading grid data for model:', model.id);
    
    const gridData = await fetchGridData(model);
    
    // Extract extrapolation configuration from model
    const maxExtrapolationKm = model.extrapolation?.maxDistanceKm ?? DEFAULT_MAX_EXTRAPOLATION_KM;
    
    const lookup = new GridLookup(
        gridData.lat,
        gridData.lon,
        gridData.botz,
        {
            landValue: LAND_VALUE,
            maxExtrapolationKm: maxExtrapolationKm
        }
    );
    
    return lookup;
}

/**
 * Validate multiple sites against model grid
 * @param {Array<Object>} sites - Array of site objects {name, lat, lon}
 * @param {Object} model - Model configuration
 * @param {Array<number>} requestedDepths - Depths requested by user
 * @returns {Promise<Array<Object>>} Array of validated sites with classification
 */
export async function validateSites(sites, model, requestedDepths = []) {
    const gridLookup = await createGridLookup(model);
    
    const validatedSites = [];
    
    for (const site of sites) {
        const classification = gridLookup.classifyPoint(
            site.lat,
            site.lon,
            requestedDepths
        );
        
        validatedSites.push({
            ...site,
            ...classification
        });
    }
    
    return validatedSites;
}

/**
 * Check if site is valid (inside or extrapolate with extrapolation enabled)
 * @param {Object} site - Validated site object
 * @param {boolean} extrapolationEnabled - Whether extrapolation is enabled
 * @returns {boolean} True if site can return data
 */
export function isSiteValid(site, extrapolationEnabled = true) {
    if (site.type === 'inside') {
        return true;
    }
    
    if (site.type === 'extrapolate' && extrapolationEnabled) {
        return true;
    }
    
    return false;
}

/**
 * Calculate spatial clusters for sites
 * @param {Array<Object>} sites - Array of validated sites with i, j indices
 * @param {number} maxPixelDistance - Maximum pixel distance for clustering
 * @returns {Array<Object>} Array of spatial clusters
 */
export function clusterSites(sites, maxPixelDistance = 100) {
    if (sites.length === 0) {
        return [];
    }
    
    // Filter to only valid sites with grid indices
    const validSites = sites.filter(s => s.cell && s.cell.i !== undefined);
    
    if (validSites.length === 0) {
        return [];
    }
    
    // Sort sites by longitude (i index)
    const sorted = [...validSites].sort((a, b) => a.cell.i - b.cell.i);
    
    const clusters = [];
    let currentCluster = [sorted[0]];
    
    for (let idx = 1; idx < sorted.length; idx++) {
        const prevSite = sorted[idx - 1];
        const currSite = sorted[idx];
        
        // Calculate pixel distance
        const iDist = Math.abs(currSite.cell.i - prevSite.cell.i);
        const jDist = Math.abs(currSite.cell.j - prevSite.cell.j);
        const pixelDist = Math.sqrt(iDist * iDist + jDist * jDist);
        
        if (pixelDist <= maxPixelDistance) {
            // Add to current cluster
            currentCluster.push(currSite);
        } else {
            // Start new cluster
            clusters.push(currentCluster);
            currentCluster = [currSite];
        }
    }
    
    // Add last cluster
    if (currentCluster.length > 0) {
        clusters.push(currentCluster);
    }
    
    // Calculate bounding box for each cluster
    return clusters.map((cluster, index) => {
        const iValues = cluster.map(s => s.cell.i);
        const jValues = cluster.map(s => s.cell.j);
        
        return {
            clusterIndex: index,
            sites: cluster,
            bbox: {
                iMin: Math.min(...iValues),
                iMax: Math.max(...iValues),
                jMin: Math.min(...jValues),
                jMax: Math.max(...jValues)
            }
        };
    });
}
