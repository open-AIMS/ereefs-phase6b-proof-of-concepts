This documentation corresponds to a redesign that was made to the UI midway through implementation. I realised that I needed to adjust where the site validation was occurring. Since this would be a large refactor I did not try to perform this in one context session, but instead created this document to record the current state, the future state and how the change would be done. I then started a new context and got the model to implement this change. Once it was complete we rewrote the specification documents to the new design.

# 11 - Step 4 Site Validation Redesign

**Part of:** [eReefs Data Extraction Tool Specification](00-index.md)  
**Status:** Implementation Specification  
**Created:** February 6, 2026  
**Purpose:** Guide for restructuring site validation from Step 2 to Step 4

---

## Table of Contents

1. [Overview](#1-overview)
2. [Current State](#2-current-state)
3. [Target State](#3-target-state)
4. [Step 2 Changes](#4-step-2-changes)
5. [Step 3 Changes](#5-step-3-changes)
6. [Step 4 Redesign](#6-step-4-redesign)
7. [Validation Logic](#7-validation-logic)
8. [Caching Strategy](#8-caching-strategy)
9. [Files to Modify](#9-files-to-modify)
10. [Implementation Order](#10-implementation-order)

---

## 1. Overview

### 1.1 Problem

Currently, site validation (checking sites against model grid) happens in Step 2 after model selection. This has issues:
- User cannot visualize which sites have problems on a map
- Depth validation cannot happen until Step 3 (depths selected), but results shown in Step 2
- The UI flow is confusing - validation results appear before all inputs are known

### 1.2 Solution

Move all site validation to Step 4 (Review), where:
- All inputs are known (sites, model, variables, depths)
- Results are displayed on an interactive map with color-coded markers
- Sites are listed in a paginated table with status
- User can see exactly what will be NaN/extrapolated before submitting

---

## 2. Current State

### 2.1 Step 2 (Variables) - Current

1. User selects model → triggers grid loading from THREDDS
2. Grid loading shows progress indicator
3. After grid loads, sites are validated against grid
4. Validation results panel shows:
   - Summary counts (inside/extrapolate/outside)
   - Table of problematic sites with distances
5. Stores `extrapolationSites` in state for Step 3

### 2.2 Step 3 (Options) - Current

1. Date range picker
2. Depth selector (if depth-dependent variables selected)
3. Interpolation method (nearest/bilinear)
4. Extrapolation checkbox - **contextual**: only enabled if Step 2 found extrapolation sites

### 2.3 Step 4 (Review) - Current

1. Summary sections:
   - Sites (count with expandable list)
   - Model and Variables
   - Date Range and Duration
   - Depths (if applicable)
   - Interpolation Method
2. Download time estimate
3. Important information box
4. Submit button

---

## 3. Target State

### 3.1 Step 2 (Variables) - Target

1. User selects model from cards
2. **No grid loading** - deferred to Step 4
3. **No validation results** - moved to Step 4
4. User selects variables from checklist
5. Next button enabled when model and ≥1 variable selected

### 3.2 Step 3 (Options) - Target

1. Date range picker (unchanged)
2. Depth selector (unchanged)
3. Interpolation method (unchanged)
4. Extrapolation checkbox - **always enabled** with explanatory text:
   - "Enable extrapolation for nearshore sites"
   - "If sites fall on land near water, values will be estimated from nearby wet cells"
   - User decides without knowing if it applies; Step 4 will reveal actual impact

### 3.3 Step 4 (Review) - Target

Restructured layout:

```
┌─────────────────────────────────────────────────────────────────────────┐
│ Step 4: Review & Submit                                                 │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│ SITES                                                                   │
│ ┌─────────────────────────────────────────────────────────────────────┐ │
│ │ ⏳ Validating sites against GBR1 Hydro grid... (45/100)             │ │
│ │ [████████████░░░░░░░░░░░░░░░░░░] 45%                                │ │
│ └─────────────────────────────────────────────────────────────────────┘ │
│                                                                         │
│ Site Validation Results                                                 │
│ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐                     │
│ │     62       │ │      3       │ │     35       │                     │
│ │ Inside Grid  │ │ Extrapolated │ │ Outside Grid │                     │
│ │   (green)    │ │   (orange)   │ │    (red)     │                     │
│ └──────────────┘ └──────────────┘ └──────────────┘                     │
│                                                                         │
│ ┌─────────────────────────────┐  ┌─────────────────────────────────┐   │
│ │                             │  │ Showing 1-100 of 100 sites      │   │
│ │         MAP                 │  │ ┌─────┬───────┬───────┬───────┐ │   │
│ │   (color-coded markers)     │  │ │Name │ Lat   │ Lon   │Status │ │   │
│ │                             │  │ ├─────┼───────┼───────┼───────┤ │   │
│ │   ● Green = Inside          │  │ │Site1│-18.15 │147.48 │ ✓     │ │   │
│ │   ● Orange = Extrapolated   │  │ │Site2│-19.16 │146.89 │ ⚠ Ext │ │   │
│ │   ● Red = Outside           │  │ │Site3│-10.50 │160.00 │ ✗ Out │ │   │
│ │   ● Grey = Validating       │  │ └─────┴───────┴───────┴───────┘ │   │
│ │                             │  │ [← Prev] 1 2 3 ... [Next →]     │   │
│ └─────────────────────────────┘  └─────────────────────────────────┘   │
│                                                                         │
│ ⚠ 35 sites are outside the grid and will return NaN                    │
│ ⚠ 3 sites will use extrapolation (IDW from nearby wet cells)           │
│ ⚠ 12 sites have depths exceeding seafloor (some depths will be NaN)    │
│                                                                         │
├─────────────────────────────────────────────────────────────────────────┤
│ MODEL AND VARIABLES                                                     │
│ GBR1 Hydro v2 • Temperature, Salinity (2 variables)                     │
├─────────────────────────────────────────────────────────────────────────┤
│ OPTIONS                                                                 │
│ 01 Jan 2020 – 31 Jan 2020 (31 days)                                    │
│ Depths: -2.35m, -5.55m, -10.0m (3 depths)                              │
│ Interpolation: Nearest neighbour                                        │
│ Extrapolation: Enabled                                                  │
├─────────────────────────────────────────────────────────────────────────┤
│ ESTIMATED DOWNLOAD                                                      │
│ ~45 chunks • ~15 minutes                                                │
│ ℹ This may take a while. Keep your browser tab open.                   │
├─────────────────────────────────────────────────────────────────────────┤
│ IMPORTANT INFORMATION                                                   │
│ • Data stored temporarily in browser                                    │
│ • Download completed files promptly                                     │
│ • Keep browser tab open during download                                 │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│                              [ Back ]  [ Submit Extraction ]            │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Step 2 Changes

### 4.1 Remove from step-variables.js

- Remove `loadAndValidateSites()` function
- Remove grid loading progress indicator
- Remove site validation results panel
- Remove `gridData` storage in state
- Remove `siteClassifications` from state
- Remove `extrapolationSites` from state

### 4.2 Simplified step-variables.js

The component should only:
1. Display model selection cards
2. Display variable checklist (filtered by selected model)
3. Enable Next button when model selected AND ≥1 variable selected

### 4.3 State Changes

Remove from wizard state:
```javascript
// REMOVE these
gridData: null,
siteClassifications: null,
extrapolationSites: []
```

---

## 5. Step 3 Changes

### 5.1 Extrapolation Checkbox

Change from conditional to always-enabled:

**Before:**
```javascript
// Checkbox disabled if no extrapolation sites detected
const hasExtrapolationSites = state.wizard.extrapolationSites?.length > 0;
checkbox.disabled = !hasExtrapolationSites;
```

**After:**
```javascript
// Checkbox always enabled
checkbox.disabled = false;
```

### 5.2 Extrapolation Help Text

Update the help text to be informative without knowing the actual sites:

```
Enable extrapolation for nearshore sites

If any selected sites fall on land but are close to water (within ~1-6 km 
depending on model resolution), their values will be estimated using 
inverse distance weighting from nearby wet cells.

You will see which sites this applies to in the next step.
```

---

## 6. Step 4 Redesign

### 6.1 Component Structure

```
step-review.js
├── Sites Section
│   ├── Validation Progress (shown during validation)
│   │   ├── Status message
│   │   └── Progress bar
│   ├── Validation Summary (shown after validation)
│   │   ├── Inside count (green badge)
│   │   ├── Extrapolated count (orange badge)
│   │   └── Outside count (red badge)
│   ├── Map Panel
│   │   ├── Leaflet map with GBR boundary
│   │   └── CircleMarkers (color by status)
│   ├── Site List Panel
│   │   ├── Pagination info
│   │   ├── Table with status column
│   │   └── Pagination controls
│   └── Warning Messages
│       ├── Outside grid warning
│       ├── Extrapolation warning
│       └── Depth warning
├── Model and Variables Section (existing, simplified)
├── Options Section (existing, simplified)
├── Estimated Download Section (existing)
├── Important Information Section (existing)
└── Submit Button (disabled during validation)
```

### 6.2 Map Markers

| Status | Color | Hex Code | Description |
|--------|-------|----------|-------------|
| Validating | Grey | #999999 | Validation in progress |
| Inside | Green | #28a745 | Point inside wet grid cell |
| Extrapolated | Orange | #fd7e14 | Point on land, within extrapolation distance |
| Outside | Red | #dc3545 | Point outside grid or too far from wet cells |
| Depth Warning | Yellow border | #ffc107 | Inside/Extrapolated but some depths exceed seafloor |

Markers with depth warnings should show their primary status color (green/orange) but with a yellow border or ring to indicate partial depth issues.

### 6.3 Marker Popup Content

On click, show popup with:
```
Site Name: Davies Reef
Latitude: -18.8325
Longitude: 147.6517
Status: Extrapolated
Distance to water: 1.24 km
Nearest cell: [j=245, i=389]
Seafloor depth: 42.5m
Depth warnings: -50.0m exceeds seafloor
```

### 6.4 Site Table Columns

| Column | Description |
|--------|-------------|
| # | Row index (1-based) |
| Name | Site name |
| Lat | Latitude (4 decimal places) |
| Lon | Longitude (4 decimal places) |
| Status | Badge: ✓ Inside, ⚠ Extrapolated, ✗ Outside |
| Distance | Distance to nearest wet cell (km) |
| Depth Issues | Count of depths exceeding seafloor, or "—" |

### 6.5 Warning Messages

Display contextual warnings below the map/table:

1. **Outside Grid Warning** (if outsideCount > 0):
   ```
   ⚠ {n} sites are outside the model grid and will return NaN for all values.
   ```

2. **Extrapolation Warning** (if extrapolatedCount > 0 AND extrapolation enabled):
   ```
   ℹ {n} sites will use extrapolation (IDW from nearby wet cells).
   ```

3. **Extrapolation Disabled Warning** (if extrapolatedCount > 0 AND extrapolation disabled):
   ```
   ⚠ {n} sites are on land near water but extrapolation is disabled. These will return NaN.
   ```

4. **Depth Warning** (if any sites have depth issues):
   ```
   ⚠ {n} sites have selected depths exceeding their seafloor. Those depths will return NaN.
   ```

---

## 7. Validation Logic

### 7.1 Validation Process

When Step 4 is entered:

1. **Check Cache** - If validation results exist and inputs unchanged, use cache
2. **Fetch Grid** - If not cached, fetch lat/lon/botz from THREDDS
3. **Build Index** - Create KD-tree spatial index on wet cells
4. **Classify Sites** - For each site:
   - Find nearest wet cells
   - Determine inside/extrapolate/outside
   - Record botz (seafloor depth)
5. **Validate Depths** - For each inside/extrapolated site:
   - Compare selected depths against botz
   - Flag depths that exceed seafloor
6. **Update UI** - Color markers, update table, show warnings

### 7.2 Site Classification

The classification must capture **all information needed for download**, not just display. The `GridLookup.classifyPoint()` already returns this - we preserve it fully.

```javascript
function classifySite(site, gridLookup, selectedDepths) {
    // Get full classification from GridLookup (includes download data)
    const result = gridLookup.classifyPoint(site.lat, site.lon);
    
    // Depth validation (only for inside/extrapolate)
    let depthWarnings = [];
    if (result.type !== 'outside' && result.botz) {
        const seafloorDepth = result.botz; // positive value
        depthWarnings = selectedDepths.filter(d => Math.abs(d) > seafloorDepth);
    }
    
    // Return FULL classification data - used for both display AND download
    return {
        // Site identification
        name: site.name,
        lat: site.lat,
        lon: site.lon,
        
        // Classification status (for display)
        status: result.type,  // 'inside', 'extrapolate', 'outside'
        distanceKm: result.distanceKm || 0,
        
        // Grid cell data (for download)
        // For 'inside': single cell with bilinear weights
        // For 'extrapolate': multiple cells with IDW weights
        cell: result.cell,              // { i, j } - primary cell
        nearestCells: result.nearestCells,  // Array of { i, j, lat, lon } for IDW
        weights: result.weights,        // Bilinear or IDW weights
        method: result.method,          // 'bilinear', 'nearest', or 'idw'
        
        // Depth data
        botz: result.botz,              // Seafloor depth at site
        depthWarnings: depthWarnings,   // Depths that exceed seafloor
        hasDepthWarnings: depthWarnings.length > 0
    };
}
```

**Key principle:** The classification result contains everything needed for the chunk-manager to construct OpenDAP requests:
- Grid indices (`cell.i`, `cell.j`) for nearest neighbor
- 4 cell indices for bilinear interpolation
- Multiple cell indices + weights for IDW extrapolation

### 7.2.1 Data Flow: Validation → Job → Download

```
Step 4 Validation                    Job Creation                     Download Phase
─────────────────                    ────────────                     ──────────────
                                                                      
GridLookup.classifyPoint()  ───►  validation.results[]  ───►  job.sites[]
     │                                    │                        │
     │ Returns:                           │ Cached in state        │ Stored in IndexedDB
     │ - cell {i, j}                      │                        │
     │ - nearestCells[]                   │                        │
     │ - weights                          │                        │
     │ - method                           │                        │
     │ - botz                             │                        │
     └────────────────────────────────────┴────────────────────────┘
                                                                      
                              SAME DATA - NO RECOMPUTATION
```

### 7.2.2 Job Creation Uses Validation Results

When user clicks Submit, the job is created from cached validation:

```javascript
function createJobFromWizard(state) {
    const validation = state.wizard.validation;
    
    return {
        jobId: generateUUID(),
        modelId: state.wizard.model,
        variables: state.wizard.variables,
        depths: state.wizard.depths,
        startDate: state.wizard.dateRange.start,
        endDate: state.wizard.dateRange.end,
        interpolation: state.wizard.interpolation,
        extrapolationEnabled: state.wizard.extrapolation,
        
        // Sites with FULL classification data from validation
        sites: validation.results.map(r => ({
            name: r.name,
            lat: r.lat,
            lon: r.lon,
            status: r.status,
            cell: r.cell,
            nearestCells: r.nearestCells,
            weights: r.weights,
            method: r.method,
            botz: r.botz,
            depthWarnings: r.depthWarnings
        })),
        
        // ... other job fields
    };
}
```

### 7.2.3 Chunk Manager Uses Job Site Data

The chunk manager reads pre-computed grid indices directly:

```javascript
function buildChunkRequests(job) {
    // Sites already have grid indices from validation
    const sitesWithCells = job.sites.filter(s => s.status !== 'outside');
    
    // Cluster sites by grid proximity
    const clusters = clusterSitesByGridIndex(sitesWithCells);
    
    for (const cluster of clusters) {
        // Get bounding box of cells to request
        const allCells = cluster.flatMap(site => {
            if (site.method === 'idw') {
                return site.nearestCells;  // Multiple cells for extrapolation
            } else if (site.method === 'bilinear') {
                return get2x2CellsAround(site.cell);  // 4 cells for bilinear
            } else {
                return [site.cell];  // Single cell for nearest
            }
        });
        
        const bbox = computeBoundingBox(allCells);
        // Request covers bbox.iMin:iMax, bbox.jMin:jMax
    }
}
```

**No re-classification happens during download.** The validation phase computes everything once, and the download phase reuses it.
```

### 7.3 Progress Reporting

For large datasets (>200 sites), report progress:

```javascript
function validateSitesWithProgress(sites, gridLookup, depths, onProgress) {
    const results = [];
    const total = sites.length;
    
    for (let i = 0; i < sites.length; i++) {
        results.push(classifySite(sites[i], gridLookup, depths));
        
        // Report progress every 10 sites or at end
        if (i % 10 === 0 || i === sites.length - 1) {
            onProgress({
                completed: i + 1,
                total: total,
                percent: Math.round((i + 1) / total * 100)
            });
        }
    }
    
    return results;
}
```

### 7.4 UI Thread vs Web Worker

**Recommendation:** Use `requestAnimationFrame` batching rather than Web Worker.

Rationale:
- Grid fetching must happen on main thread (fetch API)
- KD-tree building is fast (~50ms for GBR1 grid)
- Site classification is fast (~1ms per site)
- For 10,000 sites, total CPU time is ~10-15 seconds
- Using `requestAnimationFrame` batches allows progress updates without full Worker complexity

```javascript
async function validateSitesAsync(sites, gridLookup, depths, onProgress) {
    const results = [];
    const batchSize = 100;
    
    for (let i = 0; i < sites.length; i += batchSize) {
        const batch = sites.slice(i, i + batchSize);
        
        // Process batch
        for (const site of batch) {
            results.push(classifySite(site, gridLookup, depths));
        }
        
        // Report progress
        onProgress({
            completed: Math.min(i + batchSize, sites.length),
            total: sites.length,
            percent: Math.round(Math.min(i + batchSize, sites.length) / sites.length * 100)
        });
        
        // Yield to UI thread
        await new Promise(resolve => requestAnimationFrame(resolve));
    }
    
    return results;
}
```

---

## 8. Caching Strategy

### 8.1 What to Cache

Store in wizard state:
```javascript
validation: {
    // Cache key components
    modelId: 'gbr1_hydro_v2',
    siteHash: 'hash-of-sites-array',
    depths: [-2.35, -5.55, -10.0],
    
    // Cached data
    gridData: { /* lat, lon, botz arrays */ },
    results: [ /* array of classification results */ ],
    
    // Summary counts
    insideCount: 62,
    extrapolatedCount: 3,
    outsideCount: 35,
    depthWarningCount: 12,
    
    // Timestamp
    cachedAt: 1707235200000
}
```

### 8.2 Cache Invalidation

Invalidate cache (re-validate) when any of these change:
- `modelId` changes (different grid)
- `siteHash` changes (sites added/removed/modified)
- `depths` array changes (different depth validation)

### 8.3 Cache Check Logic

```javascript
function shouldRevalidate(state) {
    const validation = state.wizard.validation;
    if (!validation) return true;
    
    const currentSiteHash = computeSiteHash(state.wizard.sites);
    const currentDepths = state.wizard.depths;
    const currentModel = state.wizard.model;
    
    if (validation.modelId !== currentModel) return true;
    if (validation.siteHash !== currentSiteHash) return true;
    if (!arraysEqual(validation.depths, currentDepths)) return true;
    
    return false;
}
```

---

## 9. Files to Modify

### 9.1 JavaScript Files

| File | Changes |
|------|---------|
| `js/components/wizard/step-variables.js` | Remove grid loading, remove validation, simplify to model + variables only |
| `js/components/wizard/step-options.js` | Make extrapolation checkbox always enabled, update help text |
| `js/components/wizard/step-review.js` | Complete rewrite - add map, table, validation logic, progress, caching |
| `js/state.js` | Update wizard state shape - add validation cache, remove old fields |
| `js/services/grid-lookup.js` | May need minor updates for batch processing |

### 9.2 CSS Files

| File | Changes |
|------|---------|
| `css/wizard.css` | Add styles for: validation progress bar, summary badges, map/table layout in Step 4, marker legend, status badges in table |

### 9.3 Specification Files

| File | Changes |
|------|---------|
| `specs/02-ui-ux-specification.md` | Update Step 2, Step 3, Step 4 descriptions and wireframes |
| `specs/04-data-processing.md` | Update validation timing, add depth validation details |
| `specs/10-progress-tracker.md` | Update task descriptions for Stage 4 |

---

## 10. Implementation Order

### Phase 1: Simplify Step 2

1. Remove grid loading from step-variables.js
2. Remove validation results panel
3. Remove related state fields
4. Test: Step 2 should just show model cards and variable checklist

### Phase 2: Update Step 3

1. Make extrapolation checkbox always enabled
2. Update help text
3. Test: Extrapolation option always available

### Phase 3: Build Step 4 Foundation

1. Create new layout structure in step-review.js
2. Add map container and site table container
3. Add pagination logic (reuse from step-sites.js)
4. Test: Basic layout renders

### Phase 4: Add Validation Logic

1. Move grid fetching to step-review.js
2. Implement validation with progress reporting
3. Add caching logic
4. Test: Validation runs on Step 4 entry

### Phase 5: Add Visual Feedback

1. Implement color-coded markers
2. Add marker popups
3. Add status badges in table
4. Add summary count badges
5. Add warning messages
6. Test: Full visual feedback works

### Phase 6: Polish

1. Disable Submit during validation
2. Handle edge cases (0 sites, all outside, etc.)
3. Update specifications
4. Update progress tracker

---

## Appendix: Color Scheme Reference

```css
/* Status Colors */
--status-inside: #28a745;        /* Green */
--status-extrapolated: #fd7e14;  /* Orange */
--status-outside: #dc3545;       /* Red */
--status-validating: #999999;    /* Grey */
--status-depth-warning: #ffc107; /* Yellow (border) */

/* Badge Backgrounds */
--badge-inside-bg: #d4edda;
--badge-extrapolated-bg: #fff3cd;
--badge-outside-bg: #f8d7da;
```

---

## Appendix: Wireframe - Step 4 During Validation

```
┌─────────────────────────────────────────────────────────────────────────┐
│ Step 4: Review & Submit                                                 │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│ SITES                                                                   │
│ ┌─────────────────────────────────────────────────────────────────────┐ │
│ │ ⏳ Validating sites against GBR1 Hydro grid...                      │ │
│ │    Loading grid data from THREDDS...                                │ │
│ └─────────────────────────────────────────────────────────────────────┘ │
│                                                                         │
│ ┌─────────────────────────────┐  ┌─────────────────────────────────┐   │
│ │                             │  │ Showing 1-100 of 523 sites      │   │
│ │         MAP                 │  │ ┌─────┬───────┬───────┬───────┐ │   │
│ │                             │  │ │Name │ Lat   │ Lon   │Status │ │   │
│ │   ● ● ● ● ●                 │  │ ├─────┼───────┼───────┼───────┤ │   │
│ │     ● ● ●   (all grey)      │  │ │Site1│-18.15 │147.48 │ ···   │ │   │
│ │   ● ● ● ●                   │  │ │Site2│-19.16 │146.89 │ ···   │ │   │
│ │     ● ●                     │  │ │Site3│-17.50 │146.00 │ ···   │ │   │
│ │                             │  │ └─────┴───────┴───────┴───────┘ │   │
│ └─────────────────────────────┘  └─────────────────────────────────┘   │
│                                                                         │
├─────────────────────────────────────────────────────────────────────────┤
│ MODEL AND VARIABLES                                                     │
│ GBR1 Hydro v2 • Temperature, Salinity                                   │
├─────────────────────────────────────────────────────────────────────────┤
│ OPTIONS                                                                 │
│ 01 Jan 2020 – 31 Jan 2020 (31 days) • 3 depths • Nearest neighbour     │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│                              [ Back ]  [ Submit Extraction ] (disabled) │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Appendix: Wireframe - Step 4 After Validation

```
┌─────────────────────────────────────────────────────────────────────────┐
│ Step 4: Review & Submit                                                 │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│ SITES                                                                   │
│                                                                         │
│ Site Validation Results                                                 │
│ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐    │
│ │     62       │ │      3       │ │     35       │ │     12       │    │
│ │ Inside Grid  │ │ Extrapolated │ │ Outside Grid │ │ Depth Issues │    │
│ │   ●green     │ │   ●orange    │ │    ●red      │ │   ●yellow    │    │
│ └──────────────┘ └──────────────┘ └──────────────┘ └──────────────┘    │
│                                                                         │
│ ┌─────────────────────────────┐  ┌─────────────────────────────────┐   │
│ │                             │  │ Showing 1-100 of 100 sites      │   │
│ │         MAP                 │  │ ┌─────┬───────┬───────┬───────┐ │   │
│ │                             │  │ │Name │ Lat   │ Lon   │Status │ │   │
│ │   ●g ●g ●r ●g ●o            │  │ ├─────┼───────┼───────┼───────┤ │   │
│ │     ●g ●g ●r                │  │ │Site1│-18.15 │147.48 │ ✓     │ │   │
│ │   ●g ●o ●g ●r               │  │ │Site2│-19.16 │146.89 │ ⚠Ext  │ │   │
│ │     ●g ●g                   │  │ │Site3│-10.50 │160.00 │ ✗Out  │ │   │
│ │                             │  │ └─────┴───────┴───────┴───────┘ │   │
│ └─────────────────────────────┘  │ [← Prev] 1 2 3 ... [Next →]     │   │
│                                  └─────────────────────────────────┘   │
│                                                                         │
│ ⚠ 35 sites are outside the grid and will return NaN                    │
│ ℹ 3 sites will use extrapolation (IDW from nearby wet cells)           │
│ ⚠ 12 sites have depths exceeding seafloor (those depths = NaN)         │
│                                                                         │
├─────────────────────────────────────────────────────────────────────────┤
│ MODEL AND VARIABLES                                                     │
│ GBR1 Hydro v2 • Temperature, Salinity (2 variables)                     │
├─────────────────────────────────────────────────────────────────────────┤
│ OPTIONS                                                                 │
│ 01 Jan 2020 – 31 Jan 2020 (31 days) • 3 depths • Nearest neighbour     │
│ Extrapolation: Enabled                                                  │
├─────────────────────────────────────────────────────────────────────────┤
│ ESTIMATED DOWNLOAD                                                      │
│ ~45 chunks • ~15 minutes                                                │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│                              [ Back ]  [ Submit Extraction ]            │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

**End of Specification**
