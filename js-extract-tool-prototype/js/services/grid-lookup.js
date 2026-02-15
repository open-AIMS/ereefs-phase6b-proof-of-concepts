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

import {calculateBilinearWeights, calculateLinearIDWWeights, pointInCell} from '../utils/geometry.js';
import {fetchGridData} from './opendap.js';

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
 * Constants for expanding box search (matching ncaggregate)
 */
const DEFAULT_MINIMUM_NEIGHBOURS = 6;
const BOX_WIDTH_INCREASE_INCREMENT = 0.03;
const MAX_BOX_WIDTH_INCREASES = 6;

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
        
        // Build index of wet cells and spatial indexes
        this.wetCells = [];
        this.latIndex = new Map(); // lat -> array of cell indices
        this.lonIndex = new Map(); // lon -> array of cell indices
        this.buildWetCellsIndex();
        
        console.log(`[Grid Lookup] Indexed ${this.wetCells.length} cells with valid coordinates`);
    }
    
    /**
     * Build index of cells for spatial search.
     * Matches ncaggregate behavior: includes ALL cells with valid lat/lon coordinates,
     * regardless of botz value. NaN values are filtered during weighted average calculation.
     */
    buildWetCellsIndex() {
        const rows = this.latGrid.length;
        const cols = this.latGrid[0].length;
        
        for (let j = 0; j < rows - 1; j++) {
            for (let i = 0; i < cols - 1; i++) {
                const lat = this.latGrid[j][i];
                const lon = this.lonGrid[j][i];
                const botz = this.botzGrid[j][i];
                
                // Match ncaggregate: only skip cells with NaN lat/lon
                // Do NOT filter by botz here - NaN values are handled during interpolation
                if (isNaN(lat) || isNaN(lon)) {
                    continue;
                }
                
                // Get cell corners
                const corners = this.getCellCorners(i, j);
                
                const cellIndex = this.wetCells.length;
                this.wetCells.push({
                    i,
                    j,
                    lat,
                    lon,
                    botz,
                    corners
                });
                
                // Build spatial indexes for expanding box search
                if (!this.latIndex.has(lat)) {
                    this.latIndex.set(lat, []);
                }
                this.latIndex.get(lat).push(cellIndex);
                
                if (!this.lonIndex.has(lon)) {
                    this.lonIndex.set(lon, []);
                }
                this.lonIndex.get(lon).push(cellIndex);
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
     * Find nearest wet cells to a point using expanding box search (matching ncaggregate)
     * Starts with a box around the point and expands by BOX_WIDTH_INCREASE_INCREMENT
     * until it finds at least minimumNeighbours cells or reaches MAX_BOX_WIDTH_INCREASES
     * 
     * @param {number} lat - Point latitude
     * @param {number} lon - Point longitude
     * @param {number} minimumNeighbours - Minimum number of neighbours to find (default 6)
     * @returns {Array<Object>} Array of nearest cells with distances, sorted by distance
     */
    findNearestWetCells(lat, lon, minimumNeighbours = DEFAULT_MINIMUM_NEIGHBOURS) {
        if (this.wetCells.length === 0) {
            return [];
        }
        
        // Get sorted arrays of unique lat/lon values
        const sortedLats = Array.from(this.latIndex.keys()).sort((a, b) => a - b);
        const sortedLons = Array.from(this.lonIndex.keys()).sort((a, b) => a - b);
        
        let indexesWithinBox = new Set();
        let boxWidth = 0.0;
        
        // Expand box until we find enough neighbours or reach max expansions
        while (indexesWithinBox.size < minimumNeighbours && 
               boxWidth < BOX_WIDTH_INCREASE_INCREMENT * MAX_BOX_WIDTH_INCREASES) {
            boxWidth += BOX_WIDTH_INCREASE_INCREMENT;
            
            // Find all cells within lat range [lat - boxWidth, lat + boxWidth]
            const latMin = lat - boxWidth;
            const latMax = lat + boxWidth;
            const matchByLatitude = new Set();
            
            for (const cellLat of sortedLats) {
                if (cellLat >= latMin && cellLat <= latMax) {
                    const indices = this.latIndex.get(cellLat);
                    indices.forEach(idx => matchByLatitude.add(idx));
                }
            }
            
            // Find all cells within lon range [lon - boxWidth, lon + boxWidth]
            const lonMin = lon - boxWidth;
            const lonMax = lon + boxWidth;
            const matchByLongitude = new Set();
            
            for (const cellLon of sortedLons) {
                if (cellLon >= lonMin && cellLon <= lonMax) {
                    const indices = this.lonIndex.get(cellLon);
                    indices.forEach(idx => matchByLongitude.add(idx));
                }
            }
            
            // Intersection: cells that are in both lat AND lon ranges
            indexesWithinBox.clear();
            for (const idx of matchByLatitude) {
                if (matchByLongitude.has(idx)) {
                    indexesWithinBox.add(idx);
                }
            }
        }
        
        // Calculate Euclidean distances to all cells found in the box
        const neighbours = [];
        for (const cellIndex of indexesWithinBox) {
            const cell = this.wetCells[cellIndex];
            const distance = Math.sqrt(
                Math.pow(lat - cell.lat, 2) + Math.pow(lon - cell.lon, 2)
            );
            neighbours.push({
                ...cell,
                distance
            });
        }
        
        // Sort by distance and return top N
        neighbours.sort((a, b) => a.distance - b.distance);
        return neighbours.slice(0, Math.min(minimumNeighbours, neighbours.length));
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
     * Classify a point as inside, extrapolate, or outside and assign interpolation data.
     *
     * When interpolation === 'bilinear' AND the point falls inside a grid cell,
     * we return bilinear weights for the containing cell's 4 corners and set
     * method = 'bilinear'.  If any corner has NaN coordinates the bilinear path
     * cannot be used and we fall back to the IDW weighted average.
     *
     * For all other cases (nearest-neighbour, extrapolated, or bilinear-fallback)
     * we use the ncaggregate-matching expanding-box IDW approach.
     *
     * @param {number} lat - Point latitude
     * @param {number} lon - Point longitude
     * @param {Array<number>} requestedDepths - Depths requested by user
     * @param {string} interpolation - Interpolation method ('nearest' or 'bilinear')
     * @returns {Object} Classification result
     */
    classifyPoint(lat, lon, requestedDepths = [], interpolation = 'nearest') {
        const maxExtrapolationKm = this.maxExtrapolationKm;
        
        // Always find nearest cells (needed for IDW and as bilinear fallback)
        const nearest = this.findNearestWetCells(lat, lon, DEFAULT_MINIMUM_NEIGHBOURS);
        
        if (nearest.length === 0) {
            return {
                type: 'outside',
                reason: 'No wet cells found in grid'
            };
        }
        
        const closestWetCell = nearest[0];
        
        // Pre-compute IDW weights (used by 'nearest' mode and as bilinear fallback)
        const weights = calculateLinearIDWWeights(lat, lon, nearest);
        
        // Check if point is inside ANY of the nearby wet cells
        for (const cell of nearest) {
            if (pointInCell(lat, lon, cell.corners)) {
                // Point is inside this wet cell
                
                // Validate requested depths against botz
                const maxValidDepth = cell.botz;
                const depthWarnings = requestedDepths
                    .filter(d => Math.abs(d) > maxValidDepth)
                    .map(d => `Depth ${d}m exceeds seafloor (${cell.botz}m)`);
                
                // --- Bilinear path ---
                if (interpolation === 'bilinear') {
                    // Check that all 4 corner coordinates are valid
                    const { c00, c10, c01, c11 } = cell.corners;
                    const cornersValid = [c00, c10, c01, c11].every(
                        c => !isNaN(c.lat) && !isNaN(c.lon)
                    );
                    
                    if (cornersValid) {
                        return {
                            type: 'inside',
                            cell: { i: cell.i, j: cell.j },
                            botz: cell.botz,
                            nearestCells: nearest,
                            weights: calculateBilinearWeights(lat, lon, cell.corners),
                            method: 'bilinear',
                            distanceKm: cell.distance,
                            depthWarnings
                        };
                    }
                    // Corners invalid → fall through to IDW weighted
                }
                
                // --- Nearest-neighbour / IDW weighted path ---
                return {
                    type: 'inside',
                    cell: { i: cell.i, j: cell.j },
                    botz: cell.botz,
                    nearestCells: nearest,
                    weights: weights,
                    method: 'weighted',
                    distanceKm: cell.distance,
                    depthWarnings
                };
            }
        }
        
        // Point is not inside any wet cell
        // Check if it's close enough for extrapolation
        const distKm = closestWetCell.distance * 111.0; // Convert degrees to approximate km
        
        if (distKm <= maxExtrapolationKm) {
            // Close enough for extrapolation using linear IDW
            return {
                type: 'extrapolate',
                nearestCells: nearest,
                weights: weights,
                method: 'weighted',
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

    return new GridLookup(
        gridData.lat,
        gridData.lon,
        gridData.botz,
        {
            landValue: LAND_VALUE,
            maxExtrapolationKm: maxExtrapolationKm
        }
    );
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
    
    return site.type === 'extrapolate' && extrapolationEnabled;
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
