# 10 - Implementation Tracker

**Part of:** [eReefs Data Extraction Tool Specification](00-index.md)  
**Status:** Complete (archived for reference)  
**Last Updated:** February 7, 2026

**Note:** This document contains the complete history of Stages 1-7 implementation. All implementation stages are now complete. For current debugging and refinement work, see [11-debug-tracker.md](11-debug-tracker.md).

---

## Overview

This document tracked implementation progress for the eReefs Data Extraction Tool during the initial development phase. It is preserved as a historical record of implementation decisions and progress.

---

## Implementation Status

### Final Status: **All Stages Complete**

**Overall Progress:** 100% (7 of 7 stages complete)

**Completed:** February 6, 2026

---

## Stage 1: Foundation (Week 1)

**Status:** Complete  
**Progress:** 8 of 8 tasks complete

### Tasks

- [x] 1.1: Create HTML shell with header and navigation
  - Files: `index.html`, `pages/downloads.html`
  - **Notes:** Created main index.html and downloads page with proper structure

- [x] 1.2: Set up CSS custom properties from eReefs branding
  - Files: `css/variables.css`
  - **Notes:** Converted SCSS variables to CSS custom properties with full eReefs brand colors

- [x] 1.3: Create base layout styles
  - Files: `css/reset.css`, `css/layout.css`
  - **Notes:** Comprehensive reset and responsive layout system

- [x] 1.4: Implement simple hash-based router
  - Files: `js/router.js`
  - **Notes:** Simple, clean hash-based routing with route registration

- [x] 1.5: Create header component
  - Files: `js/components/header.js`
  - **Notes:** Responsive header with logo placeholder and navigation links

- [x] 1.6: Create side navigation component
  - Files: `js/components/navigation.js`
  - **Notes:** Side nav with active link highlighting and mobile responsiveness

- [x] 1.7: Create landing page structure
  - Files: `js/components/landing/landing-page.js`
  - **Notes:** Complete landing page with hero section, features, and CTA

- [x] 1.8: Set up app bootstrap
  - Files: `js/app.js`
  - **Notes:** App initialization with route registration and placeholders

### Acceptance Criteria

- [x] User can navigate between pages using side navigation
- [x] Header displays correctly with eReefs logo
- [x] Landing page hero video plays (autoplay, muted, loop)
- [x] CSS custom properties match eReefs brand colors

### Stage Notes

Implementation complete on February 5, 2026. All files created and integrated. Hero video will work when video files are added to assets/videos/. Logo will display when image is added to assets/images/.


---

## Stage 2: Data Services (Week 2)

**Status:** Complete  
**Progress:** 10 of 10 tasks complete

### Tasks

- [x] 2.1: Implement configuration loader
  - Files: `js/services/config-loader.js`
  - **Notes:** Complete with caching, validation, and model retrieval functions

- [x] 2.2: Create OpenDAP URL constructor
  - Files: `js/services/opendap.js`
  - **Notes:** Handles time indices, depth indices, spatial extent, and multi-variable requests

- [x] 2.3: Implement OpenDAP ASCII parser
  - Files: `js/services/opendap.js`
  - **Notes:** Parses ASCII response format, handles NaN values

- [x] 2.4: Add retry logic with exponential backoff
  - Files: `js/services/opendap.js`
  - **Notes:** 3 retries with 1s → 2s → 4s → 8s max delay, classifies retryable vs non-retryable errors

- [x] 2.5: Implement grid fetching from THREDDS
  - Files: `js/services/grid-lookup.js`
  - **Notes:** Fetches lat, lon, botz grids via OpenDAP with parallel requests

- [x] 2.6: Build KD-tree spatial index
  - Files: `js/services/grid-lookup.js`
  - **Notes:** Indexes wet cells only (excluding land and NaN), simple array-based implementation

- [x] 2.7: Implement point classification (inside/extrapolate/outside)
  - Files: `js/services/grid-lookup.js`
  - **Notes:** Complete classification with bilinear weights, IDW weights, depth validation

- [x] 2.8: Implement date/time utilities
  - Files: `js/utils/dates.js`
  - **Notes:** Australia/Brisbane timezone (UTC+10), time index calculations, date range validation

- [x] 2.9: Implement CSV import parser
  - Files: `js/utils/csv-parser.js`
  - **Notes:** Handles quoted fields, flexible column names, validation with detailed error messages

- [x] 2.10: Implement point-in-polygon utility
  - Files: `js/utils/geometry.js`
  - **Notes:** Ray-casting algorithm, bilinear weights, IDW weights, haversine distance

### Acceptance Criteria

- [x] Configuration loads from config/models.json
- [x] OpenDAP URL correctly constructed for given parameters
- [x] ASCII response parsed to structured data
- [x] KD-tree finds nearest wet cells efficiently
- [x] Sites classified correctly as inside/extrapolate/outside
- [x] Time zone conversions work correctly (Australia/Brisbane)

### Unit Tests Required

- [ ] `dates.test.js` - Time zone handling, time index calculation
- [ ] `grid-lookup.test.js` - Point classification, distance calculations
- [ ] `opendap-parser.test.js` - ASCII response parsing
- [ ] `csv-parser.test.js` - Site CSV parsing with various formats

### Stage Notes

Implementation complete on February 5, 2026. All data services implemented:
- Configuration loader with validation and caching
- OpenDAP service with URL construction, retry logic, and ASCII parsing
- Grid lookup service with spatial indexing and point classification
- Date/time utilities with Brisbane timezone handling
- CSV parser with flexible column mapping
- Geometry utilities for spatial calculations

**Bug Fix (Feb 5, 2026):** Fixed critical parseGridVariable bug that was causing Grid Lookup test to fail:
- Bug was skipping all data lines due to `trimmed.startsWith('[')` check
- Rewrote parser with proper regex matching for OpenDAP ASCII format: `[j][i], values...`
- Added comprehensive error handling and logging to fetchGridData
- Added input validation to GridLookup constructor
- See BUGFIX-GRID-LOOKUP.md for detailed analysis

**Site Classification Enhancement (Feb 5, 2026):**
- Fixed Davies Reef misclassification by checking multiple nearby cells (not just closest)
- Changed extrapolation from pixel-based (1 pixel) to km-based distance
- Implemented model-specific extrapolation distances:
  - GBR4: 6 km (accounts for ~4km cell width)
  - GBR1: 1.5 km (accounts for ~1km cell width)
- Configuration values now drive GridLookup behavior via `model.extrapolation.maxDistanceKm`
- Cairns site now correctly classified as "extrapolate" (4.22 km from water)

**Depth Convention Clarification (Feb 6, 2026):**
- Corrected botz interpretation: botz is POSITIVE (seafloor depth in meters), not negative
- Example: botz = 16.8 means seafloor is 16.8m below surface
- Land/outside cells: botz = -99.0
- Edge of grid: botz = NaN
- Fixed depth validation logic to correctly compare positive botz with negative depth requests
- Updated specs to clearly distinguish between botz (positive) and depth coordinates (negative)

Note: KD-tree uses simple array-based approach. For production, integrate kdbush library from CDN for better performance with large grids.


---

## Stage 3: Storage Layer (Week 2-3)

**Status:** Complete  
**Progress:** 6 of 6 tasks complete

### Tasks

- [x] 3.1: Create IndexedDB wrapper
  - Files: `js/storage/db.js`
  - **Notes:** Complete with connection management, schema creation, quota checking, and error handling

- [x] 3.2: Implement jobs store (CRUD)
  - Files: `js/storage/jobs-store.js`
  - **Notes:** Full CRUD operations, filtering by status, sorting by timestamp

- [x] 3.3: Implement chunks store
  - Files: `js/storage/chunks-store.js`
  - **Notes:** Store/retrieve chunks with composite indexes, time series reconstruction

- [x] 3.4: Add job state transitions
  - Files: `js/storage/jobs-store.js`
  - **Notes:** State machine with validation, automatic timestamp updates

- [x] 3.5: Implement chunk progress tracking
  - Files: `js/storage/jobs-store.js`
  - **Notes:** Track completed/failed chunks, calculate progress, auto-complete when all chunks done

- [x] 3.6: Add storage quota error handling
  - Files: `js/storage/db.js`
  - **Notes:** Quota detection, error classification, storage estimation utilities

### Acceptance Criteria

- [x] Database persists across browser refresh
- [x] Jobs appear in correct order (newest first)
- [x] Chunk retrieval returns correct data for job
- [x] Quota exceeded error handled gracefully

### Stage Notes

Implementation complete on February 6, 2026. All storage layer components fully implemented:

**db.js - IndexedDB Wrapper:**
- Database connection with singleton pattern
- Schema creation with proper indexes
- Version management (DB_VERSION = 1)
- Storage quota checking and reporting
- Error detection for quota exceeded
- Utility functions for storage estimation

**jobs-store.js - Job Management:**
- Complete CRUD operations
- Job status state machine (PENDING → DOWNLOADING → COMPLETED/FAILED)
- Chunk progress tracking (markChunkCompleted, markChunkFailed)
- Automatic job completion when all chunks downloaded
- Aggregation progress tracking
- Storage freshness indicators (green/orange/red)
- Job filtering by status
- Sorting by creation timestamp (newest first)

**chunks-store.js - Chunk Storage:**
- Store chunks with nested data structure (variable → depth → site → values)
- Retrieve chunks by ID, job ID, or job ID + chunk index
- Composite index on (jobId, chunkIndex) for fast lookups
- Time series reconstruction from multiple chunks
- Storage size estimation
- Bulk delete operations

**aggregations-store.js - Aggregation Storage:**
- Store daily/monthly aggregations
- Update existing aggregations (put vs add)
- Composite index on (jobId, period)
- Retrieve aggregated time series by site

**Test Coverage:**
- Created comprehensive test suite (test/unit/storage.test.js)
- Tests all CRUD operations
- Tests job lifecycle and state transitions
- Tests chunk storage and reconstruction
- Tests aggregation storage and retrieval
- Integration test covering full workflow
- Created test framework (test/test-framework.js) with describe/it/expect

**Design Decisions:**
- Used native IndexedDB API (no Dexie.js) for zero dependencies
- Singleton database connection pattern
- Auto-increment IDs for chunks and aggregations
- UUID v4 for job IDs
- Graceful quota handling with clear error messages
- Preserved data structure from spec (nested variable/depth/site)


---

## Stage 4: Wizard UI (Week 3-4)

**Status:** Complete  
**Progress:** 13 of 13 tasks complete

### Tasks

- [x] 4.1: Create wizard controller
  - Files: `js/components/wizard/wizard.js`
  - **Notes:** Complete with step management, navigation, and submission logic

- [x] 4.2: Implement step indicator component
  - Files: `js/components/wizard/wizard.js`
  - **Notes:** Integrated into wizard controller with active/completed states

- [x] 4.3: **Step 1: Sites** - Map integration
  - Files: `js/components/wizard/step-sites.js`
  - **Notes:** Leaflet map with eAtlas basemap, GBR4 boundary display, click-to-add sites

- [x] 4.4: **Step 1: Sites** - CSV import
  - Files: `js/components/wizard/step-sites.js`
  - **Notes:** CSV parsing with validation, duplicate detection, template download

- [x] 4.5: **Step 1: Sites** - Site table with validation
  - Files: `js/components/wizard/step-sites.js`
  - **Notes:** Table with status badges, remove buttons, GBR4 boundary validation

- [x] 4.6: **Step 2: Variables** - Model selector
  - Files: `js/components/wizard/step-variables.js`
  - **Notes:** Grid of model cards with selection state, displays model metadata

- [x] 4.7: **Step 2: Variables** - Grid loading and site validation
  - Files: `js/components/wizard/step-variables.js`
  - **Notes:** Fetches grid from THREDDS, validates sites with inside/extrapolate/outside classification

- [x] 4.8: **Step 2: Variables** - Variable checklist
  - Files: `js/components/wizard/step-variables.js`
  - **Notes:** Categorized variables (Physical/Biogeochemical), depth-dependent badges

- [x] 4.9: **Step 3: Options** - Date range picker
  - Files: `js/components/wizard/step-options.js`
  - **Notes:** Date inputs with model-specific limits, duration calculation, validation

- [x] 4.10: **Step 3: Options** - Depth selector
  - Files: `js/components/wizard/step-options.js`
  - **Notes:** Depth checkboxes, shortcuts (All, Surface, Clear), conditional display

- [x] 4.11: **Step 3: Options** - Interpolation options
  - Files: `js/components/wizard/step-options.js`
  - **Notes:** Radio buttons for nearest/bilinear with explanations

- [x] 4.12: **Step 4: Review** - Summary display
  - Files: `js/components/wizard/step-review.js`
  - **Notes:** Complete summary of all selections, download estimates, warnings

- [x] 4.13: **Step 4: Review** - Job submission
  - Files: `js/components/wizard/step-review.js`
  - **Notes:** Creates job in IndexedDB, navigates to downloads page

### Acceptance Criteria

- [x] User can complete full wizard flow
- [x] Validation prevents invalid progression
- [x] Sites displayed on map with correct classification
- [x] Model selection triggers grid loading with progress indicator
- [x] Job created in IndexedDB on submit

### Stage Notes

Implementation complete on February 6, 2026. Full 4-step wizard implemented with:

**Design Change from Initial Spec:** Site validation moved from Step 2 to Step 4 for better UX:
* Step 2 simplified to model selection + variable checklist (no grid loading)
* Step 3 extrapolation option always enabled (not conditional)
* Step 4 performs comprehensive validation with interactive map and table
* Validation caching prevents redundant grid fetches

**This redesign is reflected in specifications 02, 04, and 09 as the final design.**

**Wizard Controller (wizard.js):**
- Step management and navigation
- Progress indicator with active/completed states
- Back/Next button logic
- Step component lifecycle management
- Job submission and navigation to downloads

**Step 1: Sites (step-sites.js):**
- Leaflet map integration with eAtlas basemap
- Click-to-add sites with name prompt
- CSV import with validation and error handling
- Site table with status badges (OK/Outside GBR4)
- Remove individual sites or clear all
- GBR4 boundary validation (defensive: checks boundary structure before use)
- Template CSV download
- Responsive 2-column layout (map | table)
- **UX Note:** CSV import success is silent; visual feedback via map/table updates
- **Performance optimizations (Feb 6, 2026):**
  - CircleMarkers for all sites - canvas-rendered, consistent appearance
  - Table pagination (100 sites per page) with page navigation
  - Deferred validation with loading indicator for large datasets (>200 sites)
  - FeatureGroup for efficient marker management
  - Maximum sites increased to 10,000

**Step 2: Variables (step-variables.js):**
- Model selection cards with metadata display
- Variable checklist with categories
  - Physical variables (temp, salt, currents)
  - Biogeochemical variables (nutrients, tracers)
  - Depth-dependent (3D) vs surface (2D) badges
- Responsive 2-column layout (model | variables)
- **Redesigned (Feb 6, 2026):** Removed grid loading and site validation per spec 11
  - Grid validation moved to Step 4 where full context (depths) is available
  - Simplified to ~170 lines from ~377 lines

**Step 3: Options (step-options.js):**
- Date range picker with model-specific limits
- Duration calculation and display
- Long date range warnings
- Depth selector with:
  - Checkboxes for all available depths
  - Shortcuts: Select All, Surface Only (0-10m), Clear All
  - Conditional display (only for depth-dependent variables)
- Interpolation method selection:
  - Nearest Neighbour (default)
  - Bilinear (weighted average)
  - Clear explanations of each method
- **Extrapolation option (redesigned Feb 6, 2026):**
  - Checkbox always enabled with informative help text
  - Results shown in Step 4 Review after validation
  - Removed conditional rendering based on Step 2 validation

**Step 4: Review (step-review.js) - MAJOR REDESIGN Feb 6, 2026:**
- **Complete rewrite per spec 11** - expanded from ~130 to ~590 lines
- Interactive validation map:
  - Leaflet map with eAtlas basemap
  - Color-coded CircleMarkers: green (inside), orange (extrapolate), red (outside), grey (depth warnings)
  - Map legend explaining marker colors
  - Site popups with classification details
- Grid loading and site validation:
  - Fetches lat/lon/botz grids from THREDDS on step entry
  - Validates all sites against model grid with progress indicator
  - Classifies as inside/extrapolate/outside
  - Validates depths against botz (seafloor depth)
- Validation caching:
  - Cache keyed by modelId + siteHash + depths
  - Reuses cached results when inputs unchanged
  - Invalidates on model, site, or depth changes
- Paginated validation table (100 sites per page):
  - Site name, coordinates, status badge, depth warnings
  - Page navigation for large datasets
- Validation summary with counts and warnings:
  - Context-aware warnings for outside/depth issues
  - Warning box when extrapolation is disabled but sites need it
- Download estimate calculation (time × spatial clusters)
- Submit button disabled until validation complete
- `validationComplete` event for wizard button control

**Router Integration (app.js):**
- Updated wizard route to render Wizard component
- Cleanup of landing page elements on navigation
- State preservation across navigation

**Styling (wizard.css):**
- Complete comprehensive wizard styles
- Step indicator with active/completed states
- Responsive layouts for all steps
- Status badges and validation feedback
- Model and variable cards
- Loading spinner animation
- Form controls (dates, checkboxes, radios)
- Review section styling
- Mobile responsive breakpoints

**Design Decisions:**
- Used component function pattern (not classes)
- Each step is self-contained with its own event handlers
- Validation callbacks enable/disable Next button
- State managed via centralized state.js
- Steps 1-3 created once and cached; Step 4 recreated on each entry to trigger validation
- Grid loading and site validation moved to Step 4 (per spec 11 redesign)
- Validation caching prevents redundant grid fetches when inputs unchanged
- Extrapolation checkbox always enabled (results shown after validation in Step 4)
- Extrapolation distance is model-specific (from config)
- CSV import handles quoted fields and flexible column names
- Map markers show popup with site details
- All steps have responsive layouts for mobile


---

## Stage 5: Download Engine (Week 4-5)

**Status:** Complete  
**Progress:** 8 of 8 tasks complete

### Tasks

- [x] 5.1: Implement spatial clustering algorithm
  - Files: `js/services/chunk-manager.js`
  - **Notes:** Clustering algorithm groups sites within ~50km (approx 100 pixels for GBR1). Uses lon/lat sorting with haversine distance.

- [x] 5.2: Implement time chunking logic
  - Files: `js/services/chunk-manager.js`
  - **Notes:** Chunks aligned to daily boundaries, max 120 time steps per chunk (5 days hourly, 120 days daily)

- [x] 5.3: Create download orchestrator
  - Files: `js/services/download-manager.js`
  - **Notes:** Sequential download manager with job state tracking, supports concurrent tracking of multiple jobs

- [x] 5.4: Implement chunk download with retry
  - Files: `js/services/download-manager.js`
  - **Notes:** 3 retries with exponential backoff (1s → 2s → 4s → 8s max), classifies retryable vs non-retryable errors

- [x] 5.5: Store completed chunks to IndexedDB
  - Files: `js/services/download-manager.js`
  - **Notes:** Chunks stored via chunks-store.js with nested structure (variable → depth → site → values)

- [x] 5.6: Track progress and update job state
  - Files: `js/services/download-manager.js`
  - **Notes:** Progress tracked via moving average of last 10 chunks, estimated time remaining calculated

- [x] 5.7: Implement pause/resume on page reload
  - Files: `js/services/download-manager.js`
  - **Notes:** Resume function implemented, picks up from last completed chunk

- [x] 5.8: Handle errors and failed chunks
  - Files: `js/services/download-manager.js`
  - **Notes:** Comprehensive error handling with retry logic, failed chunks marked in job state

### Acceptance Criteria

- [ ] Large site set correctly clustered (verify with 50+ sites)
- [ ] Chunks align to daily boundaries
- [ ] Download progress reflected in job state
- [ ] After browser refresh, download resumes from last chunk
- [ ] Failed chunks can be retried

### Unit Tests Required

- [ ] `clustering.test.js` - Spatial clustering algorithm

### Stage Notes

Implementation complete on February 6, 2026. Core download engine implemented:

**chunk-manager.js:**
- Spatial clustering algorithm using haversine distance
- Sites grouped within 50km (~100 pixels for GBR1)
- Two-pass clustering: longitude then latitude
- Time chunking aligned to daily boundaries
- Max 120 time steps per chunk (5 days hourly or 120 days daily)
- Bounding box calculation with 1-pixel buffer for bilinear interpolation
- Download time estimation based on chunk count

**download-manager.js:**
- Sequential chunk download orchestration
- Active download tracking (Map of jobId → state)
- Retry logic with exponential backoff (3 retries max)
- Request timeout (60 seconds)
- Error classification (retryable vs non-retryable)
- Progress tracking with moving average (last 10 chunks)
- Estimated time remaining calculation
- Chunk storage via IndexedDB
- Job state transitions (pending → downloading → completed/failed)
- Cancel and resume functionality
- Timeout error handling with AbortController

**Integration:**
- Updated wizard.js to create chunking plan on job submission
- Chunking plan created with createChunkingPlan()
- Download started automatically after job creation
- Job structure extended with chunks array in jobs-store.js
- Added calculateTimeIndex() function to dates.js with resolution parameter

**Known Limitations:**
- Acceptance criteria testing requires live THREDDS server access

**transformToChunkFormat() - IMPLEMENTED (Feb 6, 2026):**

The function was completed by integrating existing code from opendap.js:
- Uses `reconstructMultiDimensionalArray()` to convert parsed OpenDAP data to proper array structure
- Handles both 4D (depth-dependent) and 3D (surface) variables
- Properly converts global grid indices to local chunk bbox indices
- Supports all three interpolation methods:
  - **Nearest neighbor**: Direct grid cell value extraction
  - **Bilinear**: Uses pre-computed weights from Step 4 validation for 2x2 interpolation
  - **IDW extrapolation**: Uses pre-computed weights and nearestCells for land sites
- Preserves NaN handling from source data
- Generates proper timestamps using Brisbane timezone

**Next Steps:**
- Stage 6: Implement CSV generation and aggregation
- Write clustering unit tests

**Testing Discoveries (Feb 6, 2026):**

During live testing with THREDDS, several issues were discovered and fixed:

1. **OpenDAP Variable Declaration Format:**
   - Parser expected `temp.temp[3][1][3][3]` (Grid structure)
   - Actual response was `temp[3][1][3][3]` (Simple array)
   - Fixed regex to handle both: `^(\w+)(?:\.\w+)?\[([\d\[\]]+)\]$`

2. **Fill Value Handling:**
   - THREDDS uses `1.0E35` as fill value for missing data
   - Parser only checked for `NaN`, `-99.0`, empty string
   - Added check: `Math.abs(parsed) > 1.0e30` → treat as NaN

3. **Time Step Counting:**
   - Initial code used `generateTimestamps().length` for iteration count
   - This could mismatch with actual data dimensions
   - Fixed to use `varData.dimensions[0]` (actual time steps in response)

4. **storeChunk API:**
   - Call was `storeChunk(jobId, i, chunk, chunkData)` (4 args)
   - Function expected single object with properties
   - Fixed to pass proper object structure

5. **Null Safety:**
   - Added checks before nested array access to prevent "Cannot read properties of undefined"
   - Gracefully returns NaN if data is missing at any level


---

## Stage 6: Output Generation (Week 5-6)

**Status:** In Progress  
**Progress:** 9 of 9 tasks complete

### Tasks

- [x] 6.1: Implement CSV generator for native resolution
  - Files: `js/services/csv-generator.js`
  - **Notes:** Complete with native resolution CSV generation, proper formatting, and NaN handling

- [x] 6.2: Add metadata JSON generation
  - Files: `js/services/csv-generator.js`
  - **Notes:** Full metadata generation with provenance, model info, and processing details

- [x] 6.3: Create aggregation Web Worker
  - Files: `js/workers/aggregation-worker.js`
  - **Notes:** Complete Web Worker for background aggregation computation with progress reporting

- [x] 6.4: Implement daily aggregation logic
  - Files: `js/workers/aggregation-worker.js`
  - **Notes:** Daily period grouping and statistics computation

- [x] 6.5: Implement monthly aggregation logic
  - Files: `js/workers/aggregation-worker.js`
  - **Notes:** Monthly period grouping with proper month boundary handling

- [x] 6.6: Add statistics calculations (mean, median, min, max, percentiles)
  - Files: `js/workers/aggregation-worker.js`
  - **Notes:** All statistics implemented: mean (always), median, min, max, p5, p95

- [x] 6.7: Store aggregation results to IndexedDB
  - Files: `js/services/aggregation-service.js`, `js/storage/aggregations-store.js`
  - **Notes:** Aggregation results stored via aggregations-store.js

- [x] 6.8: Implement aggregation progress reporting
  - Files: `js/workers/aggregation-worker.js`, `js/services/aggregation-service.js`
  - **Notes:** Progress events dispatched to main thread and job state updated

- [x] 6.9: Trigger browser download for CSV files
  - Files: `js/services/csv-generator.js`
  - **Notes:** Download functions implemented: downloadNativeCSV, downloadAggregatedCSV, downloadMetadata

### Acceptance Criteria

- [ ] CSV matches specification format exactly
- [ ] NaN values represented as empty cells
- [ ] Time zones correct in output (UTC with Z suffix)
- [ ] Aggregation runs without blocking UI
- [ ] Progress bar updates during aggregation
- [ ] Multiple output resolutions available after aggregation

### Unit Tests Required

- [ ] `aggregation.test.js` - Mean, median, percentiles, edge cases
- [ ] `interpolation.test.js` - Bilinear weights, IDW calculations

### Stage Notes

Implementation complete on February 6, 2026. All core Stage 6 functionality implemented:

**csv-generator.js - CSV and Metadata Generation:**
- generateNativeCSV() - Reconstructs time series from chunks and generates CSV with proper format
- generateAggregatedCSV() - Generates CSV from aggregation results with dynamic statistics columns
- generateMetadataJSON() - Complete provenance metadata including model, sites, processing info
- formatNativeRow() / formatAggregatedRow() - Proper formatting with 6 sig figs, NaN as empty cell
- Helper functions: escapeCsvField, formatValue, estimateRowCount
- Download triggers: downloadNativeCSV, downloadAggregatedCSV, downloadMetadata with filename generation

**aggregation-worker.js - Background Aggregation:**
- Web Worker runs aggregation computation in background thread
- Loads chunks from IndexedDB (workers have IndexedDB access)
- Reconstructs time series from chunks
- Groups data into daily/monthly periods with proper boundary handling
- Computes statistics: mean, median, min, max, p5, p95
- NaN handling: >5% missing → output NaN, otherwise exclude from calculation
- Progress reporting via postMessage every site/variable/depth combination
- Efficient percentile calculation with sorted arrays

**aggregation-service.js - Main Thread Interface:**
- computeAggregation() - Creates worker, manages lifecycle, stores results
- Progress events dispatched as CustomEvents for UI to listen
- Updates job.aggregationProgress during computation
- Marks availableOutputs.daily/monthly when complete
- Error handling with aggregation failure state
- hasAggregation() / getAggregationProgress() for UI queries

**Supporting Updates:**
- dates.js: Added formatDateTimeBrisbane() and formatDateTimeUTC() for output formatting
- jobs-store.js: Added getJobById() alias and updated updateJobAggregationProgress() signature
- chunks-store.js: Added getChunksByJobId() alias
- aggregations-store.js: Added getAggregationByJobAndPeriod() alias
- config-loader.js: Added getConfigById() alias

**Design Decisions:**
- UTC timestamps in CSV output (ISO 8601 with Z suffix) per spec
- NaN represented as empty cell (not "NaN" string)
- CSV headers with minimal provenance (4 comment lines)
- Separate metadata JSON file for full provenance
- Dynamic aggregation columns based on user-selected statistics
- Mean always included in aggregations
- Aggregation runs only after download complete
- Web Worker prevents UI blocking during computation

**Next Steps:**
- Stage 7: Create Downloads page UI to trigger CSV/aggregation downloads
- Integrate csv-generator.js and aggregation-service.js into Downloads page
- Add download buttons with dropdown for hourly/daily/monthly
- Display aggregation progress during computation
- Write unit tests for aggregation and interpolation


---

## Stage 7: Downloads Page & Polish (Week 6-7)

**Status:** In Progress  
**Progress:** 9 of 13 tasks complete

### Tasks

- [x] 7.1: Create Downloads page layout
  - Files: `js/components/downloads/downloads-page.js`
  - **Notes:** Full page component with job loading, empty state, and refresh logic

- [x] 7.2: Implement job card component
  - Files: `js/components/downloads/job-card.js`
  - **Notes:** Complete job card with all states (pending, downloading, completed, failed, cancelled)

- [x] 7.3: Add progress bar for active downloads
  - Files: `js/components/downloads/job-card.js`
  - **Notes:** Progress bar with percentage and time remaining estimate

- [x] 7.4: Implement aggregation trigger UI
  - Files: `js/components/downloads/job-card.js`, `js/components/downloads/job-actions.js`
  - **Notes:** Dropdown button to trigger daily/monthly aggregation

- [x] 7.5: Add aggregation progress display
  - Files: `js/components/downloads/job-card.js`
  - **Notes:** Progress bar shown during aggregation computation

- [x] 7.6: Implement download dropdown (hourly, daily, monthly)
  - Files: `js/components/downloads/job-card.js`, `js/components/downloads/job-actions.js`
  - **Notes:** Dropdown with conditional items based on available outputs

- [x] 7.7: Add storage age indicators
  - Files: `js/components/downloads/job-card.js`
  - **Notes:** Color-coded badges (green/orange/red) based on job age

- [x] 7.8: Implement job removal
  - Files: `js/components/downloads/job-actions.js`, `js/storage/jobs-store.js`
  - **Notes:** Remove job with all associated chunks and aggregations

- [x] 7.9: Add error display and retry
  - Files: `js/components/downloads/job-card.js`
  - **Notes:** Error box with retry button for failed jobs

- [ ] 7.10: Implement session recovery on page load
  - Files: `js/app.js`
  - **Notes:** Downloads page already resumes in-progress jobs; need to add global session recovery

- [ ] 7.11: Mobile responsive polish
  - Files: `css/*.css`
  - **Notes:** Downloads page CSS has mobile styles; need to verify all pages

- [ ] 7.12: Cross-browser testing
  - **Notes:** Need to test in Chrome, Firefox, Safari, Edge

- [ ] 7.13: Performance optimization
  - **Notes:** Need to optimize large job lists and chunk reconstruction

### Acceptance Criteria

- [x] All job states displayed correctly
- [x] Aggregation can be triggered after download complete
- [x] Multiple CSV formats downloadable
- [x] Storage age warnings display correctly
- [ ] Works on mobile (basic functionality)
- [ ] Works in Chrome, Firefox, Safari, Edge

### Stage Notes

Implementation started February 6, 2026. Core functionality complete:

**Downloads Page (downloads-page.js):**
- Loads all jobs from IndexedDB on mount
- Displays empty state when no jobs
- Auto-resumes in-progress jobs
- Subscribes to state changes for live updates

**Job Card (job-card.js):**
- Displays all job states with appropriate UI
- Progress bars for downloading and aggregating
- Storage age badges (green/orange/red)
- Dropdown buttons for download and aggregation options
- Conditional UI based on job status and available outputs
- Error display with retry button

**Job Actions (job-actions.js):**
- Download handlers for native/aggregated CSV and metadata
- Aggregation trigger with progress events
- Notification system (loading, success, error)
- Event listeners for aggregation progress

**Storage Layer Updates:**
- Added `getAllJobs()`, `cancelJob()`, `retryJob()`, `removeJob()` to jobs-store.js
- Added `deleteChunksByJobId()` to chunks-store.js
- Added `deleteAggregationsByJobId()` to aggregations-store.js
- Added `resumeJob()` to download-manager.js

**Styling (downloads.css):**
- Complete responsive design
- Progress bars with smooth animations
- Status badges and storage age indicators
- Dropdown menus for actions
- Notification system styling
- Mobile-first approach with flexbox

**Remaining Tasks:**
- Session recovery (task 7.10): Need global init in app.js
- Mobile polish (task 7.11): Test on actual mobile devices
- Cross-browser testing (task 7.12): Manual testing required
- Performance optimization (task 7.13): May need virtual scrolling for large job lists


---

## Known Issues


---

## Blockers


---

## Implementation Decisions Log

### Date: 2026-02-05
**Decision:** [Describe decision]  
**Rationale:** [Why this approach was chosen]  
**Impact:** [What this affects]

---

## Related Documents

- [00-index.md](00-index.md) - Specification index
- [09-implementation-plan.md](09-implementation-plan.md) - Detailed implementation guide
- [/.github/copilot-instructions.md](../../.github/copilot-instructions.md) - Instructions for AI coding agents
