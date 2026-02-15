# BUG-014: Extracted Values Differ from ncaggregate Production System

**Status:** ✅ Fixed  
**Priority:** CRITICAL  
**Date Reported:** 2026-02-11  
**Date Fixed:** 2026-02-12  
**Reporter:** User comparison testing

---

## Summary

When extracting data using the JS prototype, the values differ from those produced by the ncaggregate production system using identical input parameters (same sites, variables, depths, dates).

## Evidence

Two CSV files in `/tmp/` folder generated with the same input:

- `gbr4_temp_20150101-20150317.csv` - JS prototype output
- `2602.a13449b-collected.csv` - ncaggregate production output

## Root Cause Analysis

Investigation of ncaggregate source code revealed **four fundamental algorithmic differences**:

### 1. Different Weight Calculation Formula (CRITICAL)

| System           | Formula                   | Code Location                          |
|------------------|---------------------------|----------------------------------------|
| **ncaggregate**  | `weight = 1/distance`     | `IndexWithDistance.java` line 36-41    |
| **JS prototype** | `weight = 1/distance²`    | `geometry.js` `calculateIDWWeights()`  |

**ncaggregate code:**

```java
// IndexWithDistance.java
public Double getWeight() {
    if (this.distance == 0.0) {
        return INFINITE_WEIGHT;  // 999.0
    } else {
        return 1 / this.distance;  // Linear inverse: 1/d
    }
}
```

**JS prototype code:**

```javascript
// geometry.js - calculateIDWWeights()
const weights = distances.map(d => 1 / Math.pow(d, power)); // power=2, so 1/d²
```

### 2. Different Distance Calculation

| System             | Method     | Units      |
|--------------------|------------|------------|
| **ncaggregate**    | Euclidean  | Degrees    |
| **JS prototype**   | Haversine  | Kilometers |

**ncaggregate code:**

```java
// ExtractionSiteListBuilder.java
double distance = Math.sqrt(Math.pow((latitude - neighbour.getLatitude()), 2) +
    Math.pow((longitude - neighbour.getLongitude()), 2));
```

**JS prototype code:**

```javascript
// geometry.js - uses haversineDistance() returning kilometers
```

### 3. Different Number of Neighbours

| System           | Default Count | Code Location                                          |
| ---------------- | ------------- | ------------------------------------------------------ |
| **ncaggregate**  | 6             | `ExtractionSiteListBuilder.DEFAULT_MINIMUM_NEIGHBOURS` |
| **JS prototype** | 4             | `grid-lookup.js`                                       |

### 4. Different Interpolation Approach

| System | Inside Grid | Outside/Extrapolate |
| -------- | ------------- | ------------------- |
| **ncaggregate** | Weighted average of N nearest cells (always) | Same approach |
| **JS prototype** | Bilinear (4 corners) or Nearest | IDW (4 nearest wet cells) |

**ncaggregate** treats ALL sites the same - finds N nearest cells and computes weighted mean.

**JS prototype** classifies sites into:

- `inside` → bilinear interpolation from 4 cell corners
- `extrapolate` → IDW from nearest wet cells  
- `outside` → NaN

---

## Required Changes

To match ncaggregate behavior:

### Change 1: Update Weight Formula in `geometry.js`

**File:** `js/utils/geometry.js`

**Current** `calculateIDWWeights()`:

```javascript
export function calculateIDWWeights(lat, lon, neighbours, power = 2) {
    const distances = neighbours.map(n => 
        haversineDistance(lat, lon, n.lat, n.lon)
    );
    // ...
    const weights = distances.map(d => 1 / Math.pow(d, power));
    // ...
}
```

**New** - create `calculateLinearIDWWeights()`:

```javascript
/**
 * Calculate linear inverse distance weights (1/d) to match ncaggregate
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
```

### Change 2: Update Neighbor Count in `grid-lookup.js`

**File:** `js/services/grid-lookup.js`

Find all calls to `findNearestWetCells()` and change from 4 to 6 neighbours:

```javascript
// Change from:
const nearest = this.findNearestWetCells(lat, lon, 10);
// ...
nearestCells: nearest.slice(0, 4),

// To:
const nearest = this.findNearestWetCells(lat, lon, 10);
// ...
nearestCells: nearest.slice(0, 6),
```

### Change 3: Update Distance Calculation

In `grid-lookup.js` `findNearestWetCells()`, change from Haversine to Euclidean:

**Current:**

```javascript
const cellsWithDistance = this.wetCells.map(cell => ({
    ...cell,
    distance: haversineDistance(lat, lon, cell.lat, cell.lon)
}));
```

**New:**

```javascript
const cellsWithDistance = this.wetCells.map(cell => ({
    ...cell,
    distance: Math.sqrt(Math.pow(lat - cell.lat, 2) + Math.pow(lon - cell.lon, 2))
}));
```

### Change 4: Unify Interpolation Approach

The most significant architectural change - make ALL sites use the same weighted averaging:

**In `grid-lookup.js` `classifyPoint()`:**

Instead of returning different methods ('bilinear', 'nearest', 'idw'), always return:

- `nearestCells`: array of 6 nearest wet cells
- `weights`: linear IDW weights (1/d)
- `method`: 'weighted' (new unified method)

**In `download-manager.js` `extractValueWithInterpolation()`:**

Replace the switch on method with a single weighted averaging approach:

```javascript
function extractValueWithInterpolation(grid2D, localI, localJ, site, chunk, job) {
    // Always use weighted averaging of N nearest cells
    if (!site.nearestCells || !site.weights) {
        // Fallback to nearest neighbor
        return grid2D[localJ]?.[localI] ?? NaN;
    }
    
    let weightedSum = 0;
    let weightSum = 0;
    
    for (let i = 0; i < site.nearestCells.length; i++) {
        const cell = site.nearestCells[i];
        const weight = site.weights[i] || 0;
        
        const localCellI = cell.i - chunk.bbox.iMin;
        const localCellJ = cell.j - chunk.bbox.jMin;
        
        const value = grid2D[localCellJ]?.[localCellI];
        
        if (value !== undefined && !isNaN(value)) {
            weightedSum += value * weight;
            weightSum += weight;
        }
    }
    
    return weightSum > 0 ? weightedSum / weightSum : NaN;
}
```

---

## Files to Modify

1. `js/utils/geometry.js` - Add `calculateLinearIDWWeights()` function
2. `js/services/grid-lookup.js` - Change neighbor count, distance calc, unify classification
3. `js/services/download-manager.js` - Simplify to always use weighted averaging
4. `js/services/chunk-manager.js` - Update bbox calculation to include all 6 neighbor cells

---

## Testing

After implementation:

1. Extract same data as before (Davies Reef, temp, 2015-01-01 to 2015-03-17)
2. Compare output CSV with `2602.a13449b-collected.csv`
3. Values should match within floating-point precision (< 0.0001 difference)

---

## Update: Expanding Box Search Algorithm (2026-02-11)

Further investigation revealed a **fifth critical difference**: the neighbor search algorithm itself.

### 5. Different Neighbor Search Algorithm

| System             | Algorithm                   | Code Location                                  |
|--------------------|-----------------------------|------------------------------------------------|
| **ncaggregate**    | Expanding box search        | `ExtractionSiteListBuilder.java` lines 131-143 |
| **JS prototype**   | Global K-nearest neighbours | `grid-lookup.js` `findNearestWetCells()`       |

**ncaggregate algorithm:**

1. Start with a search box centered on the site
2. Box starts at width 0.0 degrees
3. Expand by `BOX_WIDTH_INCREASE_INCREMENT = 0.03` degrees each iteration
4. Find all cells within lat range `[site.lat - boxWidth, site.lat + boxWidth]`
5. Find all cells within lon range `[site.lon - boxWidth, site.lon + boxWidth]`
6. Take the intersection (cells in BOTH lat and lon ranges)
7. Stop when box contains at least `DEFAULT_MINIMUM_NEIGHBOURS = 6` cells
8. Or stop after `MAX_BOX_WIDTH_INCREASES = 6` iterations (max box width = 0.18°)
9. Calculate distances to all cells found in box
10. Sort by distance and take top 6

**JS prototype (original):**

1. Calculate distance to ALL wet cells in the grid
2. Sort all cells by distance
3. Take top N closest cells

This is fundamentally different because the expanding box may NOT find the true global nearest neighbours if they fall outside the search box boundaries.

### Implementation

Updated `grid-lookup.js`:

```javascript
// Build lat/lon indexes for efficient range queries
this.latIndex = new Map(); // lat -> array of cell indices  
this.lonIndex = new Map(); // lon -> array of cell indices

// In findNearestWetCells():
let boxWidth = 0.0;
while (indexesWithinBox.size < minimumNeighbours && 
       boxWidth < BOX_WIDTH_INCREASE_INCREMENT * MAX_BOX_WIDTH_INCREASES) {
    boxWidth += BOX_WIDTH_INCREASE_INCREMENT;
    
    // Find cells in lat range
    const matchByLatitude = new Set();
    for (const cellLat of sortedLats) {
        if (cellLat >= lat - boxWidth && cellLat <= lat + boxWidth) {
            this.latIndex.get(cellLat).forEach(idx => matchByLatitude.add(idx));
        }
    }
    
    // Find cells in lon range  
    const matchByLongitude = new Set();
    for (const cellLon of sortedLons) {
        if (cellLon >= lon - boxWidth && cellLon <= lon + boxWidth) {
            this.lonIndex.get(cellLon).forEach(idx => matchByLongitude.add(idx));
        }
    }
    
    // Intersection: cells in BOTH ranges
    indexesWithinBox.clear();
    for (const idx of matchByLatitude) {
        if (matchByLongitude.has(idx)) {
            indexesWithinBox.add(idx);
        }
    }
}
```

### Functional Test

Created `test/functional-test-expanding-box.html` to verify the implementation:

**Test Parameters:**

- Time: 2015-01-01T00:00
- Model: GBR4 v2
- Variable: temperature
- Depth: -1.5m
- Site: "Site 1" at (-19.16884, 146.89124)
- Expected value: 31.239610998145917 (from production ncaggregate)

The test:

1. Loads GBR4 v2 grid
2. Uses expanding box search to find 6 nearest cells
3. Downloads temperature data for the single time point
4. Applies linear IDW weighted averaging
5. Compares result with expected ncaggregate value

---

## Resolution (2026-02-12)

### Implementation Completed

All five algorithmic changes have been implemented and tested:

1. ✅ Linear IDW weights (1/d) - `calculateLinearIDWWeights()` added to geometry.js
2. ✅ Euclidean distance in degrees - Updated in `findNearestWetCells()`
3. ✅ 6 neighbors - Changed from 4 to 6 throughout
4. ✅ Unified weighted averaging - All sites now use 'weighted' method
5. ✅ Expanding box search - Implemented with spatial indexes (latIndex, lonIndex)

### Critical Discovery

During debugging, discovered that ncaggregate includes ALL cells with valid lat/lon in the spatial index, regardless of botz value. This means:

- Cells with `botz = NaN` are included in neighbor selection
- Cells with `botz = -99` (land) are included in neighbor selection
- NaN data values are skipped during weighted average calculation

JS prototype now matches this behavior exactly.

### Test Results

**Functional Test:** `test/functional-test-expanding-box.html`

| Metric                 | Value                                  |
|------------------------|----------------------------------------|
| JS Extracted           | 31.23961084                            |
| Production ncaggregate | 31.23961100                            |
| Difference             | 0.00000016 (1.6×10⁻⁷)                  |
| Status                 | ✅ **PASS** (within 0.00001 tolerance) |

**Neighbor Comparison:**

Both systems now select the same 6 neighbors:

- Cell (280,22) - distance 0.02122619
- Cell (279,22) - distance 0.03378001 (has NaN value, skipped in calculation)
- Cell (280,21) - distance 0.05636955
- Cell (280,23) - distance 0.05948268
- Cell (279,23) - distance 0.06288204
- Cell (279,21) - distance 0.06499072

### Files Modified

1. `js/utils/geometry.js` (+30 lines)
2. `js/services/grid-lookup.js` (+83/-47 lines)
3. `js/services/download-manager.js` (+10/-53 lines)
4. `js/services/chunk-manager.js` (+21/-28 lines)
5. `test/functional-test-expanding-box.html` (new file)

### ncaggregate Debug Test

Created `ExtractionSiteDebugTest.java` in ncaggregate repository for verification:

- `debugExtractionSite()` - Outputs neighbor table with weights and values
- `debugCellComparison()` - Compares cells between systems
- `debugGridAroundSite()` - Shows expanding box iterations

**Run with:**

```bash
cd /path/to/ereefs-netcdf-aggregator
mvn test -Dtest=ExtractionSiteDebugTest#debugExtractionSite
```

---

## Notes

- This is a **fundamental algorithmic change** that will produce different values than before
- All previous extractions from the JS prototype used incorrect interpolation
- Users should be informed that data may differ from previous extractions after this fix
- The expanding box search may find different neighbor cells than global KNN in edge cases
- The tiny floating-point difference (1.6×10⁻⁷) is expected and acceptable for Java/JavaScript interop
