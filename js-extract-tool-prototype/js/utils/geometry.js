/**
 * Geometry Utilities
 * 
 * Point-in-polygon and other geometric calculations.
 * Uses ray-casting algorithm for point-in-polygon test.
 * 
 * See specs/04-data-processing.md for spatial lookup details.
 */

/**
 * Test if a point is inside a polygon using ray-casting algorithm
 * @param {number} lat - Point latitude
 * @param {number} lon - Point longitude
 * @param {Array<Array<number>>} polygon - Array of [lon, lat] coordinates
 * @returns {boolean} True if point is inside polygon
 */
export function pointInPolygon(lat, lon, polygon) {
    if (!polygon || polygon.length < 3) {
        return false;
    }
    
    let inside = false;
    
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const [xi, yi] = polygon[i];
        const [xj, yj] = polygon[j];
        
        const intersect = ((yi > lat) !== (yj > lat)) &&
            (lon < (xj - xi) * (lat - yi) / (yj - yi) + xi);
        
        if (intersect) {
            inside = !inside;
        }
    }
    
    return inside;
}

/**
 * Test if a point is inside a cell defined by four corners
 * @param {number} lat - Point latitude
 * @param {number} lon - Point longitude
 * @param {Object} corners - Cell corners {c00, c10, c01, c11}
 * @returns {boolean} True if point is inside cell
 */
export function pointInCell(lat, lon, corners) {
    if (!corners || !corners.c00 || !corners.c10 || !corners.c01 || !corners.c11) {
        return false;
    }
    
    // Create polygon from corners
    const polygon = [
        [corners.c00.lon, corners.c00.lat],
        [corners.c10.lon, corners.c10.lat],
        [corners.c11.lon, corners.c11.lat],
        [corners.c01.lon, corners.c01.lat]
    ];
    
    return pointInPolygon(lat, lon, polygon);
}

/**
 * Calculate haversine distance between two points
 * @param {number} lat1 - First point latitude
 * @param {number} lon1 - First point longitude
 * @param {number} lat2 - Second point latitude
 * @param {number} lon2 - Second point longitude
 * @returns {number} Distance in kilometers
 */
export function haversineDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth radius in kilometers
    
    const dLat = toRadians(lat2 - lat1);
    const dLon = toRadians(lon2 - lon1);
    
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    
    return R * c;
}

/**
 * Convert degrees to radians
 * @param {number} degrees - Angle in degrees
 * @returns {number} Angle in radians
 */
function toRadians(degrees) {
    return degrees * Math.PI / 180;
}

/**
 * Convert radians to degrees
 * @param {number} radians - Angle in radians
 * @returns {number} Angle in degrees
 */
export function toDegrees(radians) {
    return radians * 180 / Math.PI;
}

/**
 * Calculate approximate pixel distance on a curvilinear grid
 * @param {number} lat - Point latitude
 * @param {number} lon - Point longitude
 * @param {Object} cell - Cell with lat/lon coordinates
 * @param {number} avgPixelSizeDeg - Average pixel size in degrees
 * @returns {number} Distance in pixels
 */
export function distanceInPixels(lat, lon, cell, avgPixelSizeDeg = 0.01) {
    const distDeg = Math.sqrt(
        Math.pow(lat - cell.lat, 2) +
        Math.pow(lon - cell.lon, 2)
    );
    return distDeg / avgPixelSizeDeg;
}

/**
 * Calculate bilinear interpolation weights for a point within a cell
 * @param {number} lat - Point latitude
 * @param {number} lon - Point longitude
 * @param {Object} corners - Cell corners {c00, c10, c01, c11}
 * @returns {Object} Weights for each corner {w00, w10, w01, w11}
 */
export function calculateBilinearWeights(lat, lon, corners) {
    // For curvilinear grids, this is approximate
    // Use simple rectangular approximation
    
    const latMin = Math.min(corners.c00.lat, corners.c10.lat, corners.c01.lat, corners.c11.lat);
    const latMax = Math.max(corners.c00.lat, corners.c10.lat, corners.c01.lat, corners.c11.lat);
    const lonMin = Math.min(corners.c00.lon, corners.c10.lon, corners.c01.lon, corners.c11.lon);
    const lonMax = Math.max(corners.c00.lon, corners.c10.lon, corners.c01.lon, corners.c11.lon);
    
    // Calculate normalized position (0-1) within bounding box
    const u = (lon - lonMin) / (lonMax - lonMin);
    const v = (lat - latMin) / (latMax - latMin);
    
    // Clamp to [0, 1]
    const uClamped = Math.max(0, Math.min(1, u));
    const vClamped = Math.max(0, Math.min(1, v));
    
    // Calculate weights
    return {
        w00: (1 - uClamped) * (1 - vClamped),
        w10: uClamped * (1 - vClamped),
        w01: (1 - uClamped) * vClamped,
        w11: uClamped * vClamped
    };
}

/**
 * Calculate inverse distance weighting (IDW) weights
 * @param {number} lat - Point latitude
 * @param {number} lon - Point longitude
 * @param {Array<Object>} neighbours - Array of neighbor cells with lat/lon
 * @param {number} power - Power parameter (default 2)
 * @returns {Array<number>} Array of weights (same length as neighbours)
 */
export function calculateIDWWeights(lat, lon, neighbours, power = 2) {
    // Calculate distances
    const distances = neighbours.map(n => 
        haversineDistance(lat, lon, n.lat, n.lon)
    );
    
    // Handle case where point coincides with a neighbor
    const minDistance = Math.min(...distances);
    if (minDistance < 0.001) { // < 1 meter
        const index = distances.indexOf(minDistance);
        return neighbours.map((_, i) => i === index ? 1.0 : 0.0);
    }
    
    // Calculate inverse distance weights
    const invDistances = distances.map(d => 1 / Math.pow(d, power));
    const sum = invDistances.reduce((a, b) => a + b, 0);
    
    // Normalize weights
    return invDistances.map(w => w / sum);
}

/**
 * Calculate linear inverse distance weights (1/d) to match ncaggregate production system
 * Uses Euclidean distance in degrees (not Haversine km) and linear inverse (not squared)
 * 
 * @param {number} lat - Point latitude
 * @param {number} lon - Point longitude  
 * @param {Array<Object>} neighbours - Array of neighbor cells with lat/lon
 * @returns {Array<number>} Array of normalized weights
 */
export function calculateLinearIDWWeights(lat, lon, neighbours) {
    // Use Euclidean distance in degrees (matching ncaggregate)
    const distances = neighbours.map(n => 
        Math.sqrt(Math.pow(lat - n.lat, 2) + Math.pow(lon - n.lon, 2))
    );
    
    // Handle case where point coincides with a neighbor
    const minDistance = Math.min(...distances);
    if (minDistance < 1e-9) {
        const index = distances.indexOf(minDistance);
        return neighbours.map((_, i) => i === index ? 1.0 : 0.0);
    }
    
    // Linear inverse: weight = 1/d (not 1/d²)
    const weights = distances.map(d => 1 / d);
    
    // Normalize
    const sum = weights.reduce((a, b) => a + b, 0);
    return weights.map(w => w / sum);
}

/**
 * Calculate bounding box for an array of points
 * @param {Array<Object>} points - Array of objects with lat/lon properties
 * @returns {Object} Bounding box {latMin, latMax, lonMin, lonMax}
 */
export function calculateBoundingBox(points) {
    if (!points || points.length === 0) {
        return null;
    }
    
    let latMin = Infinity;
    let latMax = -Infinity;
    let lonMin = Infinity;
    let lonMax = -Infinity;
    
    for (const point of points) {
        if (point.lat < latMin) latMin = point.lat;
        if (point.lat > latMax) latMax = point.lat;
        if (point.lon < lonMin) lonMin = point.lon;
        if (point.lon > lonMax) lonMax = point.lon;
    }
    
    return { latMin, latMax, lonMin, lonMax };
}

/**
 * Parse GeoJSON polygon coordinates
 * @param {Object} geojson - GeoJSON object
 * @returns {Array<Array<Array<number>>>} Array of polygon coordinate arrays
 */
export function parseGeoJSONPolygon(geojson) {
    if (!geojson || !geojson.type) {
        throw new Error('Invalid GeoJSON object');
    }
    
    if (geojson.type === 'Polygon') {
        return geojson.coordinates[0]; // Exterior ring
    } else if (geojson.type === 'MultiPolygon') {
        // Return first polygon's exterior ring
        return geojson.coordinates[0][0];
    } else if (geojson.type === 'Feature' && geojson.geometry) {
        return parseGeoJSONPolygon(geojson.geometry);
    } else if (geojson.type === 'FeatureCollection' && geojson.features) {
        // Return first feature's polygon
        return parseGeoJSONPolygon(geojson.features[0]);
    }
    
    throw new Error(`Unsupported GeoJSON type: ${geojson.type}`);
}
