# 04 - Data Processing

**Part of:** [eReefs Data Extraction Tool Specification](00-index.md)  
**Status:** Draft  
**Last Updated:** February 6, 2026

---

## Table of Contents

1. [Request Performance Insights](#1-request-performance-insights)
2. [Chunking Strategy](#2-chunking-strategy)
3. [Site Management and Validation](#3-site-management-and-validation)
4. [Spatial Interpolation and Extrapolation](#4-spatial-interpolation-and-extrapolation)
5. [Temporal Aggregation](#5-temporal-aggregation)
6. [OpenDAP Request Construction](#6-opendap-request-construction)

---

## 1. Request Performance Insights

### 1.1 Key Takeaways

Understanding OpenDAP performance characteristics is critical for optimal chunking strategy.

**Performance Rules (from empirical testing):**

* Request cost is dominated by **time steps**, not spatial extent or variable count
* Performance correlates more closely with **number of days / backend files accessed** than raw data size
* Switching to a new time range is the **primary performance bottleneck**
* Each OpenDAP ASCII request has a **fixed initial response cost of ~10 seconds** before data starts streaming
* After initial response, data streams slowly at approximately **300 kB per second**
* Very large spatial requests become **bandwidth bound** due to payload size
* Increasing spatial extent within a time slice has **minimal impact on initial response time** until payloads become large
* Spatial requests up to roughly **100 × 100 pixels** add only a few seconds to initial response
* Locations within approximately **100 pixels** should be **clustered into shared spatial requests**
* Requesting **multiple variables in a single call does not significantly slow responses**
* Variables are stored in the same backend files and should be **grouped per request**
* Backend exhibits **file-level caching** behaviour
* Repeating the same or similar request often **halves initial response time**
* Cache benefits are largely lost when **switching time periods**

### 1.2 Optimal Strategy

Based on performance characteristics:

* **Chunk primarily by time**
* **Align chunks to daily file boundaries**
* For each time chunk:
  * Request **all variables together**
  * Request **all nearby locations together**
* **Minimize switching between time blocks**

See [§2 Chunking Strategy](#2-chunking-strategy) for implementation details.

---

## 2. Chunking Strategy

### 2.1 Purpose

Large extraction requests are decomposed into smaller, resumable chunks. The strategy is based on the proven approach from the JavaScript PoC.

### 2.2 Chunk Definition

A **chunk** is a single OpenDAP request that retrieves data for:

* **One time block** (aligned to daily file boundaries)
* **All selected variables** (grouped together)
* **A spatial cluster of nearby sites** (within ~100 pixels)
* **All selected depths**

### 2.3 Chunking Rules

#### Rule 1: Primary Chunking Axis is Time

* Chunks are aligned to daily file boundaries in the source data
* Each chunk can contain up to **120 time steps**:
  * **5 days** for hourly data (Hydro model)
  * **120 days** for daily data (BGC model)
* Chunks should align with day boundaries

**Example:** For a 30-day hourly request:
* Chunk 1: Days 1-5 (120 hours)
* Chunk 2: Days 6-10 (120 hours)
* Chunk 3: Days 11-15 (120 hours)
* Chunk 4: Days 16-20 (120 hours)
* Chunk 5: Days 21-25 (120 hours)
* Chunk 6: Days 26-30 (120 hours)
* Total: 6 chunks

#### Rule 2: Spatial Clustering

* Sites within approximately **100 grid pixels** of each other are grouped into clusters
* A bounding box is computed for each cluster
* Data for the entire bounding box is downloaded, then filtered to requested sites
* This reduces request count while adding minimal bandwidth overhead

**Clustering Algorithm:**

1. Sort sites by longitude
2. For each site, measure distance to next site in grid coordinates
3. If distance > 100 pixels, start new cluster
4. Repeat for latitude within each longitude cluster
5. Result: Multiple spatial clusters per job

**Example:** 50 sites spread across GBR:
* Sites 1-20 (close together in northern GBR): Cluster A
* Sites 21-35 (close together in central GBR): Cluster B
* Sites 36-50 (close together in southern GBR): Cluster C
* Total: 3 spatial clusters

#### Rule 3: Variable Grouping

* All selected variables are requested together per chunk
* Variables share backend files, so grouping has minimal performance cost
* Reduces total request count

#### Rule 4: Depth Handling

* All selected depths are included in each chunk request
* Depth slicing does not significantly impact request time

### 2.4 Chunk Size Targets

* **Target chunk download time:** 10-30 seconds
* Provides responsive progress feedback while maintaining efficiency
* Chunk size may be adjusted based on observed performance

### 2.5 Total Chunk Calculation

```
total_chunks = (time_chunks) × (spatial_clusters)
```

**Where:**
* `time_chunks = ceil(total_days / days_per_chunk)`
* `spatial_clusters` = number of spatial clusters (from clustering algorithm)

**Example:**
* 30 days hourly data: 6 time chunks (5 days each)
* 50 sites in 3 spatial clusters
* Total chunks: 6 × 3 = **18 chunks**

### 2.6 Chunk Storage

Each completed chunk is immediately stored in IndexedDB:

* Raw hourly data is preserved
* Only pixels around sites are retained from clustered downloads (not full cluster data)
* Chunk includes metadata for reconstruction:
  * Chunk index
  * Time range
  * Spatial cluster ID
  * Variable list
  * Depth list
* Chunks are indexed by job ID and chunk index

See [05-storage-recovery.md](05-storage-recovery.md) for storage details.

### 2.7 Progress Calculation

```
progress_percentage = (completed_chunks / total_chunks) × 100
```

UI displays: "Chunk X of Y" with progress bar.

---

## 3. Site Management and Validation

### 3.1 Maximum Sites

The application supports up to **10,000 sites** per extraction job. This provides flexibility for users with large monitoring networks while preventing excessive request complexity.

### 3.2 Site Import

Sites are imported via CSV with required columns:

| Column | Aliases | Format | Required |
|--------|---------|--------|----------|
| Name | `name` | String | Yes |
| Latitude | `lat`, `latitude` | Decimal degrees | Yes |
| Longitude | `lon`, `longitude` | Decimal degrees | Yes |

**Validation on Import:**

* CSV must have header row
* Column names are case-insensitive
* Latitude range: -90 to 90
* Longitude range: -180 to 180
* Duplicate site names allowed (distinguished by coordinates)

**parseCSV Return Format:**
* On success: Returns `{ sites: Array, warnings: Array }` (warnings may be empty)
* On failure: Throws Error with descriptive message
* Does not return `{ success: boolean, errors: Array }` format

### 3.3 Manual Site Addition

Via map interface:

1. User clicks map location
2. Modal prompts: "Enter site name"
3. Site added to table and shown on map
4. Coordinates captured from click event

### 3.4 Site Validation

#### Validation Timing

Site validation occurs in **Step 4 (Review)** after the user has selected:
* Sites (Step 1)
* Model and variables (Step 2)  
* Depths, date range, interpolation, and extrapolation options (Step 3)

This timing ensures:
* All required inputs are known (especially depths for depth validation)
* Results can be visualized on an interactive map
* User receives comprehensive feedback before job submission

#### GBR4 Boundary Check (Step 1)

During CSV import in Step 1, sites are checked against the GBR4 boundary (largest model extent) as a quick validation:
* Loads low-resolution GeoJSON boundary
* Sites outside GBR4 boundary are flagged with warning
* Warning: "X sites are outside the maximum model domain and will not return data"
* This is informational only - full validation happens in Step 4

#### Full Grid Validation (Step 4)

When Step 4 is entered, comprehensive validation occurs:
1. Fetch lat/lon/botz grids from THREDDS via OpenDAP
2. Build KD-tree spatial index on wet cells only (botz > 0)
3. Classify each site: inside, extrapolate, or outside
4. Validate selected depths against seafloor depth (botz)
5. Display results on interactive map with color-coded markers
6. Show paginated table with site status
7. Display contextual warning messages

See [§3.6 Grid Index Mapping](#36-grid-index-mapping) for algorithm details.

### 3.5 Validation Caching

Validation results are cached in wizard state to avoid redundant grid fetching:

**Cache Key:**
* Model ID
* Sites hash (computed from site coordinates)
* Depths array

**Cache Invalidation:**

Cache is cleared and re-validation triggered when:
* User changes model selection (Step 2)
* User adds/removes/modifies sites (Step 1, then navigates back to Step 4)
* User changes depth selection (Step 3, then navigates back to Step 4)

**Cache Structure:**

```javascript
validation: {
  modelId: 'gbr1_hydro_v2',
  siteHash: 'hash-of-coordinates',
  depths: [-2.35, -5.55, -10.0],
  gridData: { /* lat, lon, botz arrays */ },
  results: [ /* array of site classifications */ ],
  insideCount: 62,
  extrapolatedCount: 3,
  outsideCount: 35,
  depthWarningCount: 12,
  cachedAt: 1707235200000
}
```

**Benefits:**
* Avoids re-fetching ~10-20 MB grids from THREDDS
* Allows instant re-display when user clicks Back then Next
* Preserves validation state during wizard navigation

### 3.6 Grid Index Mapping

**Overview:**

Grid lookup uses lat/lon and bathymetry (`botz`) grids fetched directly from THREDDS via OpenDAP. A KD-tree spatial index enables fast point-to-cell mapping.

**Grid Variables Required:**

| Variable | Purpose |
|----------|---------|
| `latitude` | Cell center latitude for spatial lookup |
| `longitude` | Cell center longitude for spatial lookup |
| `botz` | Bathymetry - determines wet/dry cells and max valid depth |

**Cell Classification using `botz`:**

| `botz` Value | Cell Type | Can Request Data? |
|--------------|-----------|-------------------|
| Positive (e.g., 16.8, 4000.0) | Wet cell | Yes, if requested depth < botz |
| -99.0 | Dry cell (land) or outside model | No - candidate for extrapolation |
| NaN | Edge of grid (outside domain) | No - outside model domain |

**Note:** `botz` represents seafloor depth (positive values in meters). Larger positive values = deeper water. Land cells and cells outside the model domain are marked as -99.0.

**Depth Sign Conventions:**

The model uses **different sign conventions** for different purposes:

* **`botz` (seafloor depth):** POSITIVE values (e.g., 16.8m, 4000.0m)
  - This is the bathymetry - how deep the water is at each cell
  - Example: botz = 50.0 means seafloor is 50 meters below surface
  
* **Depth coordinates (`zc` values):** NEGATIVE values (e.g., -10.0m, -50.0m)
  - These are the depths at which variables are measured
  - Example: -10.0 means 10 meters below surface
  - User selects from these negative values in the UI

* **Validation:** When user requests depth -50m at a site where botz = 30.0, this is invalid (requesting 50m deep at a location only 30m deep)

**Validation Behavior:**
* Step 2 always classifies sites (regardless of extrapolation setting)
* Sites classified as "extrapolate" are stored in state for Step 3
* Step 3 shows extrapolation checkbox only if sites need it
* **Extrapolation:** If enabled in Step 3, `idw` is used to estimate value
* **Invalid Depths:** Values requested deeper than `botz` are returned as `NaN`

**Algorithm:**

1. Fetch latitude, longitude, and botz grids from THREDDS (~3-4 seconds for GBR1)
2. Build spatial index on **wet cell centers only** (where botz ≠ -99.0 and not NaN)
3. For each site:
   a. Find nearest wet cells (check multiple, not just closest)
   b. Check if site is inside any nearby wet cell (point-in-polygon)
   c. If inside wet cell: classify as `inside`, record `botz` as max valid depth
   d. If not inside but on land: check distance to nearest wet cell (km, not pixels)
   e. If within model's `maxDistanceKm`: classify as `extrapolate`
   f. If outside grid or too far from wet cells: classify as `outside`

**Note:** Distance is measured in kilometers using haversine formula, not grid pixels, to handle variable-resolution curvilinear grids.

**Pseudocode:**

```javascript
class GridLookup {
    constructor(latGrid, lonGrid, botzGrid, landValue = -99.0) {
        this.botzGrid = botzGrid;
        this.landValue = landValue;
        
        // Build KD-tree on WET cell centers only
        this.wetCells = [];
        const points = [];
        
        for (let j = 0; j < latGrid.length - 1; j++) {
            for (let i = 0; i < latGrid[0].length - 1; i++) {
                const lat = latGrid[j][i];
                const lon = lonGrid[j][i];
                const botz = botzGrid[j][i];
                
                // Skip cells outside grid (NaN) or land (botz = -99.0)
                if (isNaN(lat) || isNaN(lon) || botz === landValue) {
                    continue;
                }
                
                points.push(lon, lat);
                this.wetCells.push({ 
                    i, j, 
                    lat, lon, 
                    botz,  // Maximum valid depth for this cell
                    corners: this.getCellCorners(i, j, latGrid, lonGrid)
                });
            }
        }
        
        this.index = new KDBush(points.length / 2, ...);
    }
    
    classifyPoint(lat, lon, requestedDepths) {
        // Find nearest wet cells (check multiple for containment)
        const nearest = this.findNearestWetCells(lat, lon, 10);
        if (nearest.length === 0) {
            return { type: 'outside', reason: 'No wet cells found nearby' };
        }
        
        // Check if point is inside ANY nearby wet cell (not just closest)
        // Cell center distance doesn't guarantee containment
        for (const cell of nearest) {
            if (this.pointInCell(lat, lon, cell.corners)) {
            // Validate requested depths against botz
            const maxValidDepth = Math.abs(closestWetCell.botz);
            const depthWarnings = requestedDepths
                .filter(d => Math.abs(d) > maxValidDepth)
                .map(d => `Depth ${d}m exceeds seafloor (${closestWetCell.botz}m)`);
            
            return {
                type: 'inside',
                cell: { i: closestWetCell.i, j: closestWetCell.j },
                botz: closestWetCell.botz,
                weights: this.calculateBilinearWeights(lat, lon, closestWetCell),
                method: 'bilinear',
                depthWarnings
            };
        }
        
        // Point is not inside a wet cell - check if it's on land
        const containingCell = this.findContainingCell(lat, lon);
        const closestWetCell = nearest[0];
        
        if (containingCell && this.botzGrid[containingCell.j][containingCell.i] === this.landValue) {
            // Point is on land - check distance to nearest wet cell (km)
            const distanceKm = this.haversineDistance(lat, lon, closestWetCell.lat, closestWetCell.lon);
            
            if (distanceKm <= this.maxExtrapolationKm) {
                return {
                    type: 'extrapolate',
                    nearestCells: nearest.slice(0, 4),
                    weights: this.calculateIDWWeights(lat, lon, nearest),
                    method: 'idw',
                    distanceKm,
                    botz: closestWetCell.botz,
                    warning: `Site is on land, ${distanceKm.toFixed(2)} km from water`
                };
            }
        }
        
        return { 
            type: 'outside', 
            distanceKm: this.haversineDistance(lat, lon, closestWetCell.lat, closestWetCell.lon),
            reason: `Too far from wet cells (max: ${this.maxExtrapolationKm} km)`
        };
    }
}
```

**Site Classification Types:**

| Type | Description | Interpolation Method |
|------|-------------|---------------------|
| `inside` | Point inside wet model cell (botz ≠ -99.0) | Bilinear (4 corners) |
| `extrapolate` | Point on land but within ~1 pixel of wet cell | IDW (nearest wet cells) |
| `outside` | Point too far from wet cells or outside grid | N/A (returns NaN) |

**Depth Validation:**

For each site classified as `inside` or `extrapolate`:
- The `botz` value indicates maximum valid depth
- If user requests a depth deeper than `botz`, that depth will return NaN
- UI should warn users when requested depths exceed seafloor

**Example:**
- Site at reef with `botz = -15.5` (15.5m deep)
- User requests depths: -2.35m, -9.0m, -18.0m, -24.0m
- Valid: -2.35m, -9.0m
- Warning: -18.0m, -24.0m exceed seafloor depth

**Bilinear Interpolation Weights:**

For points inside a valid cell, inverse bilinear interpolation determines (u,v) weights:
- u, v ∈ [0,1] represent position within the cell quadrilateral
- Value = (1-u)(1-v)·V00 + u(1-v)·V10 + (1-u)v·V01 + uv·V11

**IDW Extrapolation Weights:**

For points requiring extrapolation from land:
- Only extrapolate to adjacent wet cells (~1 pixel distance)
- weight_i = (1/d_i²) / Σ(1/d_j²)
- Uses 2-4 nearest wet cells
- Do NOT extrapolate into seafloor (below botz)

Use standard ray-casting algorithm or library (e.g., Turf.js).

### 3.7 Duplicate Grid Cells

If multiple sites map to the same grid cell:

* Each site receives identical data values
* Sites are distinguished by `site_name` in output
* No deduplication is performed—user intent is preserved

**Rationale:** Users may intentionally place multiple sites at same location with different names for analysis purposes.

---

## 4. Spatial Interpolation and Extrapolation

### 4.1 Interpolation Options

Users select interpolation method in Step 3:

| Method | Description | Implementation |
|--------|-------------|----------------|
| **Nearest neighbour** | Value from closest grid cell centre | Download single grid cell per site |
| **Bilinear** | Weighted average of surrounding 2×2 grid cells | Download 2×2 grid around each site |

### 4.2 Extrapolation for Nearshore Sites

Sites that fall in land/excluded cells but are near valid data can use extrapolation:

| Method | Description | When Used |
|--------|-------------|----------|
| **IDW** | Inverse distance weighted average from 2-4 nearest valid cells | Sites classified as `extrapolate` |

**User Control:**
* Extrapolation checkbox appears in Step 3 (Options)
* Checkbox is contextual: disabled if no sites need extrapolation, enabled if some do
* Default when applicable: Enabled (checkbox checked)
* If disabled: Extrapolated sites return NaN

**Distance Limit:**
* Maximum extrapolation distance is **model-specific** (configured per model)
* GBR4 (~4km cells): 6 km threshold
* GBR1 (~1km cells): 1.5 km threshold
* Distance accounts for cell width plus reasonable nearshore buffer
* Sites beyond threshold are classified as `outside`

### 4.3 Default Behaviour

* Default interpolation: **Nearest neighbour**
* Default extrapolation: **Allowed** (with warning)
* Bilinear interpolation is optional and clearly explained in UI

### 4.4 Implementation Impact

#### Nearest Neighbour

* Download single grid cell per site cluster
* Site mapped to grid indices (i, j) from validation stage
* Minimal data volume

**OpenDAP Request:**

```
https://.../model.nc.ascii?
  var[time_start:time_end][depth][j][i],
  var2[time_start:time_end][depth][j][i]
```

#### Bilinear Interpolation

* Download 2×2 grid around each site
* When clustering nearby sites, expand bounding box by 1 pixel in each direction
* Interpolation computed client-side after download
* Negligible impact on download time (1 vs 4 pixels is within noise)

**OpenDAP Request:**

```
https://.../model.nc.ascii?
  var[time_start:time_end][depth][j:j+1][i:i+1],
  var2[time_start:time_end][depth][j:j+1][i:i+1]
```

**Client-Side Calculation:**

```javascript
// Pseudo-code for bilinear interpolation
function bilinear(lat, lon, gridData) {
  // gridData contains 2x2 grid with center coordinates
  const weights = calculateWeights(lat, lon, gridData.coords);
  
  let interpolatedValue = 0;
  for (let cell of gridData.cells) {
    interpolatedValue += cell.value * weights[cell.index];
  }
  
  return interpolatedValue;
}
```

### 4.5 Output Metadata

The output CSV includes:

* `interpolation` column: Method used for this site
  * `nearest` - Nearest neighbour (single cell)
  * `bilinear` - Bilinear interpolation (2×2 cells)
  * `idw` - Inverse distance weighting extrapolation (2-4 nearest valid cells)
* `distance_km` column: Distance from site to nearest grid cell centre

This ensures transparency about data provenance.

**Extrapolated sites** are clearly marked:
* `interpolation` = `idw` indicates extrapolation was used
* `distance_km` shows how far site was from valid data
* Metadata file includes full details of contributing cells and weights

### 4.6 Future Enhancement: Post-Download Interpolation

A future version could:

* Always download 2×2 grid data
* Choose interpolation method after download
* Generate different outputs with different interpolation

This requires storing additional grid data and is **out of scope** for initial implementation.

---

## 5. Temporal Aggregation

### 5.1 Native Temporal Resolution

The initial implementation always downloads data at the native model temporal resolution:

* **GBR1/GBR4 Hydro:** Hourly
* **BGC models:** Daily

### 5.2 Aggregation Options

Users may select temporal aggregation in Step 3:

* **Hourly** (native, no aggregation for Hydro models)
* **Daily**
* **Monthly**

### 5.3 Aggregation Statistics

When aggregation is enabled, users select which statistics to include:

| Statistic | Default | Description | Calculation |
|-----------|---------|-------------|-------------|
| Mean | Always included | Arithmetic mean | `sum(values) / count` |
| Median | Optional | Middle value | 50th percentile |
| Min | Optional | Minimum value | `min(values)` |
| Max | Optional | Maximum value | `max(values)` |
| P5 | Optional | 5th percentile | Value at 5th percentile |
| P95 | Optional | 95th percentile | Value at 95th percentile |

### 5.4 Aggregation Rules

#### Rule 1: No Partial Periods

* Aggregation only includes complete periods
* If date range starts mid-month, that partial month is excluded from monthly aggregation
* Daily aggregation requires all hours present for that day

**Example (Daily Aggregation):**

User selects: Jan 15 12:00 - Jan 17 18:00

* Jan 15: Excluded (partial day)
* Jan 16: Included (complete day: 00:00-23:00)
* Jan 17: Excluded (partial day)
* Output: 1 day only

#### Rule 2: NaN Handling in Aggregation

* If more than 5% of input values in an aggregation period are NaN, the output is NaN
* Otherwise, NaN values are excluded from the calculation
* This allows minor data gaps without invalidating long-term averages

**Example:**

Daily aggregation with 24 hourly values:
* If 1 value is NaN: Aggregate using 23 values
* If 2 values are NaN: Output is NaN (>5% missing)

#### Rule 3: Aggregation is Client-Side

* Hourly data is downloaded and stored locally
* Aggregation is computed from stored data when generating output
* This allows multiple output options from a single download

### 5.5 Multi-Resolution Output

After download completes, users may generate multiple outputs:

* **Download hourly CSV** (native resolution)
* **Download daily aggregate CSV** (with selected statistics)
* **Download monthly aggregate CSV** (with selected statistics)

This is a post-download operation that does not require re-downloading data.

**Implementation:**

When user clicks "Download CSV" dropdown:

1. Retrieve all chunks from IndexedDB
2. Reconstruct full time series
3. If hourly: Generate CSV directly
4. If daily/monthly: Compute aggregates, then generate CSV

See [06-output-specification.md](06-output-specification.md) for output format details.

### 5.6 Aggregation Performance

**Web Workers (Recommended):**

For large datasets, aggregation computation should run in a Web Worker to avoid blocking the UI.

```javascript
// Main thread
const worker = new Worker('aggregation-worker.js');
worker.postMessage({data: hourlyData, period: 'daily', stats: ['mean', 'max']});
worker.onmessage = (e) => {
  const aggregatedData = e.data;
  generateCSV(aggregatedData);
};
```

### 5.7 Future Enhancement: Pre-Aggregated Data

A future version may support pre-calculated aggregated datasets:

* Daily, monthly, and annual aggregates on a regular grid
* Significantly faster download for users who only need mean values
* Would require logic to switch data sources based on user requirements
* **Out of scope** for initial implementation

---

## 6. OpenDAP Request Construction

### 6.1 URL Structure

OpenDAP ASCII request format:

```
{endpoint}.ascii?{variable_constraints}
```

**Example:**

```
https://thredds.nci.org.au/thredds/dodsC/fx3/GBR4_H4p0_ABARRAr2_OBRAN2020_FG2Gv3_Dhnd.ncml.ascii?
  temp[0:23][5][320][450],
  salt[0:23][5][320][450]
```

### 6.2 Dimension Slicing

**Format:** `variable[dim1_start:dim1_end][dim2_index][...]`

**Dimensions (typical eReefs order):**

1. **Time:** `[start_index:end_index]` (range)
2. **Depth:** `[depth_index]` (single value, or range if multiple depths)
3. **Latitude (j):** `[j_index]` or `[j_start:j_end]` (for clusters)
4. **Longitude (i):** `[i_index]` or `[i_start:i_end]` (for clusters)

### 6.3 Construction Algorithm

**Inputs:**
* Model configuration (from [03-configuration-schema.md](03-configuration-schema.md))
* Chunk definition (time range, spatial cluster, variables, depths)
* Grid indices (from site validation)

**Steps:**

1. **Get time indices:**
   
   **CRITICAL:** Use pre-calculated time indices from the chunk if available. Do NOT recalculate from date strings.
   
   ```javascript
   // Prefer pre-calculated indices (preserves time precision)
   const timeStart = chunk.timeStartIndex ?? calculateTimeIndex(chunk.startDate, model.time);
   const timeEnd = chunk.timeEndIndex ?? calculateTimeIndex(chunk.endDate, model.time);
   ```
   
   **Why this matters:** Date strings may lose time-of-day precision (e.g., "2020-01-04" defaults to 00:00). For hourly models, a 4-day request (2020-01-01 to 2020-01-04) should include all 96 hours (ending at 2020-01-04T23:00), not just 72 hours (ending at 2020-01-04T00:00). Pre-calculated indices from the chunk manager already account for this.

2. **Get depth indices:**
   ```javascript
   const depthIndices = chunk.depths.map(d => 
     model.depths.values.indexOf(d)
   );
   ```

3. **Get spatial extent:**
   ```javascript
   const iMin = Math.min(...cluster.sites.map(s => s.i));
   const iMax = Math.max(...cluster.sites.map(s => s.i));
   const jMin = Math.min(...cluster.sites.map(s => s.j));
   const jMax = Math.max(...cluster.sites.map(s => s.j));
   ```

4. **Build constraint strings:**
   ```javascript
   const constraints = [];
   for (const variable of chunk.variables) {
     if (variable.depthDependent) {
       for (const depthIndex of depthIndices) {
         constraints.push(
           `${variable.id}[${timeStart}:${timeEnd}][${depthIndex}][${jMin}:${jMax}][${iMin}:${iMax}]`
         );
       }
     } else {
       constraints.push(
         `${variable.id}[${timeStart}:${timeEnd}][${jMin}:${jMax}][${iMin}:${iMax}]`
       );
     }
   }
   ```

5. **Construct final URL:**
   ```javascript
   const url = `${model.opendap.endpoint}.ascii?${constraints.join(',')}`;
   ```

### 6.4 Response Parsing

OpenDAP ASCII response format:

```
Dataset {
  Grid {
    Array:
      Float32 temp[time = 24][depth = 1][lat = 1][lon = 1];
    Maps:
      Float64 time[time = 24];
      Float32 depth[depth = 1];
      Float32 lat[lat = 1];
      Float32 lon[lon = 1];
  } temp;
} model.nc;

---------------------------------------------
temp[24][1][1][1]
[0][0][0], 25.432, 25.401, 25.389, ...
```

**Fill Values:**

THREDDS uses multiple representations for missing/invalid data:
- `NaN` - explicit not-a-number
- `-99.0` - land/dry cell marker in some contexts
- `1.0E35` (or similar large values >1.0e30) - THREDDS fill value
- Empty string

All of these should be converted to JavaScript `NaN` during parsing.

**Important:** N-dimensional arrays are represented with **N-1 bracket indices** per line. The last dimension is comma-separated values. For example:
- 2D array `[j][i]`: Line format is `[j], value1, value2, ...` (1 index + values)
- 4D array `[t][k][j][i]`: Line format is `[t][k][j], value1, value2, ...` (3 indices + values)

**Parsing Algorithm:**

1. Split response into metadata and data sections (delimiter: `---`)
2. Parse data section:
   * Extract variable name
   * Extract dimensions
   * Parse array values (flexible regex handles any dimension count)
3. Match values to time steps, depths, and sites
4. Store in chunk structure

See JavaScript PoC for proven parsing implementation.

---

## Related Documents

* **[01-architecture-overview.md](01-architecture-overview.md)** - System architecture
* **[02-ui-ux-specification.md](02-ui-ux-specification.md)** - UI for data processing options
* **[03-configuration-schema.md](03-configuration-schema.md)** - Configuration that drives processing
* **[05-storage-recovery.md](05-storage-recovery.md)** - Chunk storage
* **[06-output-specification.md](06-output-specification.md)** - Output formats

---

**Next:** See [05-storage-recovery.md](05-storage-recovery.md) for persistence and error handling.
