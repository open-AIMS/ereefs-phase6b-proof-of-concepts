# 09 - Implementation Plan

**Part of:** [eReefs Data Extraction Tool Specification](00-index.md)  
**Status:** Complete (archived for reference)  
**Last Updated:** February 7, 2026

**Note:** All 7 implementation stages are complete. This document is archived for reference. For current debugging/refinement work, see [11-debug-tracker.md](11-debug-tracker.md).

---

## Table of Contents

1. [Design Decisions](#1-design-decisions)
2. [Technology Stack](#2-technology-stack)
3. [Project Structure](#3-project-structure)
4. [Implementation Stages](#4-implementation-stages)
5. [Module Dependencies](#5-module-dependencies)
6. [Testing Strategy](#6-testing-strategy)
7. [Development Workflow](#7-development-workflow)
8. [Implementation Hints for Agents](#8-implementation-hints-for-agents)

---

## 1. Design Decisions

The following decisions have been made to guide implementation:

| Decision | Choice | Rationale |
|----------|--------|-----------|
| **Framework** | Vanilla JavaScript (ES6+ modules) | Simplicity, no build step, native browser support |
| **Build step** | None (pure CSS, native ES modules) | User preference for zero build complexity |
| **CSS** | CSS custom properties (no SCSS) | Eliminates need for SCSS compilation |
| **Mapping** | Leaflet with eAtlas WMTS basemap | Established library, custom basemap |
| **Spatial indexing** | kdbush + point-in-polygon | Fast KD-tree for wet cell lookup |
| **Concurrent jobs** | 1 active at a time | Simplicity, avoids overwhelming THREDDS |
| **Download Manager** | Dedicated page (not panel) | Accessible via side navigation |
| **Chunk resume** | Yes, from last successful chunk | Resilience for long downloads |
| **CSV generation** | On-demand when user clicks download | Avoids holding large strings in memory |
| **Aggregation timing** | Post-download, user-triggered | Supports multiple output resolutions |
| **Aggregation processing** | Web Workers | Keeps UI responsive during computation |
| **Config files** | Runtime fetch (JSON) | Allows updates without redeploying app |
| **Browser support** | Modern browsers + basic mobile | Desktop-focused with graceful degradation |

---

## 2. Technology Stack

### 2.1 Core Technologies

| Technology | Version | Purpose |
|------------|---------|---------|
| HTML5 | - | Semantic structure |
| CSS3 | - | Styling with custom properties |
| JavaScript | ES6+ (ES2020) | Application logic, native modules |
| Leaflet | 1.9.x | Interactive mapping |
| kdbush | 4.x | Spatial indexing (KD-tree) |

### 2.2 External Dependencies (CDN)

**Important:** Leaflet must be included in `index.html` before the app module loads.

```html
<!-- In <head> -->
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
      integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="
      crossorigin=""/>

<!-- Before app.js -->
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
        integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="
        crossorigin=""></script>

<!-- KDBush (ES module) - for future optimization -->
<script type="module">
import KDBush from 'https://unpkg.com/kdbush@4.0.2/index.js';
</script>
```

### 2.3 Basemap Configuration

```javascript
// eAtlas World Bright-Earth basemap via WMS
const basemapUrl = 'https://maps.eatlas.org.au/maps/gwc/service/wms';
const basemapLayer = L.tileLayer.wms(basemapUrl, {
    layers: 'ea-be:World_Bright-Earth-e-Atlas-basemap',
    format: 'image/jpeg',
    transparent: false,
    version: '1.1.1',
    tiled: true,
    attribution: '© eAtlas'
});
```

### 2.4 No Build Tools Required

The project uses:
- Native ES modules (`<script type="module">`)
- CSS custom properties (no SCSS)
- Direct file serving (any static HTTP server)

For local development:
```bash
# Python (built-in)
python -m http.server 8080

# Node.js (if available)
npx serve

# VS Code Live Server extension
```

---

## 3. Project Structure

```
js-extract-tool-prototype/
├── index.html                      # Main entry point
├── pages/
│   ├── downloads.html              # Download Manager page
│   └── about.html                  # About page (optional)
├── js/
│   ├── app.js                      # Application bootstrap
│   ├── router.js                   # Simple hash-based routing
│   ├── state.js                    # Global state management
│   │
│   ├── components/
│   │   ├── header.js               # Global header component
│   │   ├── navigation.js           # Side navigation
│   │   ├── wizard/
│   │   │   ├── wizard.js           # Wizard controller
│   │   │   ├── step-sites.js       # Step 1: Sites
│   │   │   ├── step-variables.js   # Step 2: Variables
│   │   │   ├── step-options.js     # Step 3: Options
│   │   │   └── step-review.js      # Step 4: Review
│   │   ├── downloads/
│   │   │   ├── downloads-page.js   # Downloads page controller
│   │   │   ├── job-card.js         # Individual job card
│   │   │   └── job-actions.js      # Job action handlers
│   │   └── landing/
│   │       └── landing-page.js     # Landing page
│   │
│   ├── services/
│   │   ├── opendap.js              # OpenDAP request/parsing
│   │   ├── config-loader.js        # Configuration fetching
│   │   ├── grid-lookup.js          # Spatial lookup (KD-tree)
│   │   ├── chunk-manager.js        # Chunking logic
│   │   ├── download-manager.js     # Download orchestration
│   │   └── csv-generator.js        # CSV file generation
│   │
│   ├── storage/
│   │   ├── db.js                   # IndexedDB wrapper
│   │   ├── jobs-store.js           # Job CRUD operations
│   │   └── chunks-store.js         # Chunk storage
│   │
│   ├── workers/
│   │   └── aggregation-worker.js   # Web Worker for aggregation
│   │
│   └── utils/
│       ├── dates.js                # Date/timezone utilities
│       ├── validation.js           # Input validation
│       ├── csv-parser.js           # CSV import parsing
│       └── geometry.js             # Point-in-polygon, etc.
│
├── css/
│   ├── variables.css               # CSS custom properties (colors, fonts)
│   ├── reset.css                   # CSS reset/normalize
│   ├── layout.css                  # Page layout, grid
│   ├── components.css              # Component styles
│   ├── wizard.css                  # Wizard-specific styles
│   ├── downloads.css               # Downloads page styles
│   └── map.css                     # Map-specific styles
│
├── config/
│   ├── models.json                 # Model definitions
│   └── schema/
│       └── model.schema.json       # JSON schema for validation
│
├── assets/
│   ├── data/
│   │   └── GBR4_boundary.json      # Boundary for initial validation
│   ├── images/
│   │   └── (logos, diagrams)
│   └── videos/
│       └── (hero videos)
│
├── test/
│   ├── test-runner.html            # Browser-based test runner
│   ├── unit/
│   │   ├── dates.test.js
│   │   ├── grid-lookup.test.js
│   │   ├── interpolation.test.js
│   │   ├── aggregation.test.js
│   │   ├── clustering.test.js
│   │   └── opendap-parser.test.js
│   └── fixtures/
│       ├── sample-opendap-response.txt
│       └── sample-grid-data.json
│
└── specs/
    └── (specification documents)
```

---

## 4. Implementation Stages

### Overview

The implementation is divided into 7 stages, designed for incremental delivery and testing:

```
Stage 1: Foundation
    ↓
Stage 2: Data Services
    ↓
Stage 3: Storage Layer
    ↓
Stage 4: Wizard UI
    ↓
Stage 5: Download Engine
    ↓
Stage 6: Output Generation
    ↓
Stage 7: Polish & Testing
```

---

### Stage 1: Foundation (Week 1)

**Goal:** Basic application shell with routing and styling.

#### Tasks

| # | Task | Files | Depends On |
|---|------|-------|------------|
| 1.1 | Create HTML shell with header and navigation | `index.html`, `pages/downloads.html` | - |
| 1.2 | Set up CSS custom properties from eReefs branding | `css/variables.css` | - |
| 1.3 | Create base layout styles | `css/reset.css`, `css/layout.css` | 1.2 |
| 1.4 | Implement simple hash-based router | `js/router.js` | 1.1 |
| 1.5 | Create header component | `js/components/header.js` | 1.1 |
| 1.6 | Create side navigation component | `js/components/navigation.js` | 1.1 |
| 1.7 | Create landing page structure | `js/components/landing/landing-page.js` | 1.1, 1.3 |
| 1.8 | Set up app bootstrap | `js/app.js` | 1.4, 1.5, 1.6 |

#### Deliverables

- [ ] Working navigation between Landing, Wizard (placeholder), Downloads
- [ ] Correct eReefs branding (colors, fonts)
- [ ] Responsive header
- [ ] Hero section with video background

#### Acceptance Criteria

```
✓ User can navigate between pages using side navigation
✓ Header displays correctly with eReefs logo
✓ Landing page hero video plays (autoplay, muted, loop)
✓ CSS custom properties match eReefs brand colors
```

---

### Stage 2: Data Services (Week 2)

**Goal:** Core data fetching and processing utilities.

#### Tasks

| # | Task | Files | Depends On |
|---|------|-------|------------|
| 2.1 | Implement configuration loader | `js/services/config-loader.js` | - |
| 2.2 | Create OpenDAP URL constructor | `js/services/opendap.js` | - |
| 2.3 | Implement OpenDAP ASCII parser | `js/services/opendap.js` | - |
| 2.4 | Add retry logic with exponential backoff | `js/services/opendap.js` | 2.2 |
| 2.5 | Implement grid fetching from THREDDS | `js/services/grid-lookup.js` | 2.2 |
| 2.6 | Build KD-tree spatial index | `js/services/grid-lookup.js` | 2.5 |
| 2.7 | Implement point classification (inside/extrapolate/outside) | `js/services/grid-lookup.js` | 2.6 |
| 2.8 | Implement date/time utilities | `js/utils/dates.js` | - |
| 2.9 | Implement CSV import parser | `js/utils/csv-parser.js` | - |
| 2.10 | Implement point-in-polygon utility | `js/utils/geometry.js` | - |

#### Deliverables

- [ ] Configuration loading from JSON
- [ ] OpenDAP request construction and parsing
- [ ] Grid lookup with wet/dry cell classification
- [ ] CSV file parsing for site import

#### Acceptance Criteria

```
✓ Configuration loads from config/models.json
✓ OpenDAP URL correctly constructed for given parameters
✓ ASCII response parsed to structured data
✓ KD-tree finds nearest wet cells efficiently
✓ Sites classified correctly as inside/extrapolate/outside
✓ Time zone conversions work correctly (Australia/Brisbane)
```

#### Unit Tests Required

- `dates.test.js` - Time zone handling, time index calculation
- `grid-lookup.test.js` - Point classification, distance calculations
- `opendap-parser.test.js` - ASCII response parsing
- `csv-parser.test.js` - Site CSV parsing with various formats

---

### Stage 3: Storage Layer (Week 2-3)

**Goal:** IndexedDB persistence for jobs and chunks.

#### Tasks

| # | Task | Files | Depends On |
|---|------|-------|------------|
| 3.1 | Create IndexedDB wrapper | `js/storage/db.js` | - |
| 3.2 | Implement jobs store (CRUD) | `js/storage/jobs-store.js` | 3.1 |
| 3.3 | Implement chunks store | `js/storage/chunks-store.js` | 3.1 |
| 3.4 | Implement aggregations store | `js/storage/aggregations-store.js` | 3.1 |
| 3.5 | Add job state transitions | `js/storage/jobs-store.js` | 3.2 |
| 3.6 | Implement chunk progress tracking | `js/storage/jobs-store.js` | 3.2, 3.3 |
| 3.7 | Add storage quota error handling | `js/storage/db.js` | 3.1 |

#### Deliverables

- [ ] IndexedDB database created with correct schema (3 stores: jobs, chunks, aggregations)
- [ ] Jobs can be created, read, updated, deleted
- [ ] Chunks stored and retrieved by job ID
- [ ] Aggregations stored and retrieved by job ID and period
- [ ] Job state transitions work correctly

#### Acceptance Criteria

```
✓ Database persists across browser refresh
✓ Jobs appear in correct order (newest first)
✓ Chunk retrieval returns correct data for job
✓ Quota exceeded error handled gracefully
```

---

### Stage 4: Wizard UI (Week 3-4)

**Goal:** Complete 4-step extraction wizard.

#### Tasks

| # | Task | Files | Depends On |
|---|------|-------|------------|
| 4.1 | Create wizard controller | `js/components/wizard/wizard.js` | Stage 1 |
| 4.2 | Implement step indicator component | `js/components/wizard/wizard.js` | 4.1 |
| 4.3 | **Step 1: Sites** - Map integration | `js/components/wizard/step-sites.js` | Stage 2 |
| 4.4 | **Step 1: Sites** - CSV import | `js/components/wizard/step-sites.js` | 2.9 |
| 4.5 | **Step 1: Sites** - Site table with GBR4 boundary validation | `js/components/wizard/step-sites.js` | 4.3, 4.4 |
| 4.6 | **Step 2: Variables** - Model selector (cards) | `js/components/wizard/step-variables.js` | 2.1 |
| 4.7 | **Step 2: Variables** - Variable checklist | `js/components/wizard/step-variables.js` | 4.6 |
| 4.8 | **Step 3: Options** - Date range picker | `js/components/wizard/step-options.js` | 2.8 |
| 4.9 | **Step 3: Options** - Depth selector | `js/components/wizard/step-options.js` | 4.6 |
| 4.10 | **Step 3: Options** - Interpolation options | `js/components/wizard/step-options.js` | - |
| 4.11 | **Step 3: Options** - Extrapolation option (always enabled) | `js/components/wizard/step-options.js` | - |
| 4.12 | **Step 4: Review** - Validation map and table | `js/components/wizard/step-review.js` | 2.5, 2.7 |
| 4.13 | **Step 4: Review** - Site validation with progress | `js/components/wizard/step-review.js` | 4.12 |
| 4.14 | **Step 4: Review** - Validation caching | `js/components/wizard/step-review.js` | 4.13 |
| 4.15 | **Step 4: Review** - Summary display | `js/components/wizard/step-review.js` | 4.3-4.11 |
| 4.16 | **Step 4: Review** - Job submission | `js/components/wizard/step-review.js` | Stage 3, 4.13 |

#### Deliverables

- [ ] Complete 4-step wizard with navigation
- [ ] Map with site markers and boundary display in Step 1
- [ ] CSV import with validation
- [ ] Simplified Step 2 (model selection + variables)
- [ ] Always-enabled extrapolation option in Step 3
- [ ] Interactive validation map in Step 4
- [ ] Paginated validation table in Step 4
- [ ] Validation caching for performance
- [ ] Job creation with embedded validation results

#### Acceptance Criteria

```
✓ User can complete full wizard flow
✓ Validation prevents invalid progression
✓ Step 2 simplified - no grid loading
✓ Step 4 displays interactive map with color-coded markers
✓ Site validation runs on Step 4 entry with progress indicator
✓ Validation results cached and reused on Back/Next
✓ Job created in IndexedDB with full classification data
```

#### Stage Notes

Implementation complete on February 6, 2026. Full 4-step wizard implemented.

**Design Change:** Site validation moved from Step 2 to Step 4 per final design:
* Step 2 simplified to model selection + variable checklist (no grid loading)
* Step 3 extrapolation option always enabled (not conditional)
* Step 4 performs comprehensive validation with interactive map and table
* Validation caching prevents redundant grid fetches

Key implementation details documented in [10-progress-tracker.md](10-progress-tracker.md) Stage 4 notes.

---

### Stage 5: Download Engine (Week 4-5)

**Goal:** Chunk-based download orchestration with progress tracking.

#### Tasks

| # | Task | Files | Depends On |
|---|------|-------|------------|
| 5.1 | Implement spatial clustering algorithm | `js/services/chunk-manager.js` | 2.6 |
| 5.2 | Implement time chunking logic | `js/services/chunk-manager.js` | 2.8 |
| 5.3 | Create download orchestrator | `js/services/download-manager.js` | 5.1, 5.2 |
| 5.4 | Implement chunk download with retry | `js/services/download-manager.js` | 2.2, 2.4 |
| 5.5 | Store completed chunks to IndexedDB | `js/services/download-manager.js` | Stage 3 |
| 5.6 | Track progress and update job state | `js/services/download-manager.js` | 3.4 |
| 5.7 | Implement pause/resume on page reload | `js/services/download-manager.js` | 5.5, 5.6 |
| 5.8 | Handle errors and failed chunks | `js/services/download-manager.js` | 5.4 |

#### Deliverables

- [ ] Sites clustered into spatial groups
- [ ] Time range chunked appropriately
- [ ] Downloads execute sequentially
- [ ] Progress persisted to IndexedDB
- [ ] Resume works after browser refresh

#### Acceptance Criteria

```
✓ Large site set correctly clustered (verify with 50+ sites)
✓ Chunks align to daily boundaries
✓ Download progress reflected in job state
✓ After browser refresh, download resumes from last chunk
✓ Failed chunks can be retried
```

#### Unit Tests Required

- `clustering.test.js` - Spatial clustering algorithm

---

### Stage 6: Output Generation (Week 5-6)

**Goal:** CSV generation and aggregation with Web Workers.

#### Tasks

| # | Task | Files | Depends On |
|---|------|-------|------------|
| 6.1 | Implement CSV generator for native resolution | `js/services/csv-generator.js` | Stage 3 |
| 6.2 | Add metadata JSON generation | `js/services/csv-generator.js` | Stage 3 |
| 6.3 | Create aggregation Web Worker | `js/workers/aggregation-worker.js` | - |
| 6.4 | Implement daily aggregation logic | `js/workers/aggregation-worker.js` | 6.3 |
| 6.5 | Implement monthly aggregation logic | `js/workers/aggregation-worker.js` | 6.3 |
| 6.6 | Add statistics calculations (mean, median, min, max, percentiles) | `js/workers/aggregation-worker.js` | 6.4 |
| 6.7 | Store aggregation results to IndexedDB | `js/workers/aggregation-worker.js` | Stage 3 |
| 6.8 | Implement aggregation progress reporting | `js/workers/aggregation-worker.js` | 6.3 |
| 6.9 | Trigger browser download for CSV files | `js/services/csv-generator.js` | 6.1 |

#### Deliverables

- [ ] CSV generated in correct format (long format, proper columns)
- [ ] Metadata JSON generated with full provenance
- [ ] Daily and monthly aggregations computed in Web Worker
- [ ] Aggregation progress displayed in UI
- [ ] Files download via browser

#### Acceptance Criteria

```
✓ CSV matches specification format exactly
✓ NaN values represented as empty cells
✓ Time zones correct in output
✓ Aggregation runs without blocking UI
✓ Progress bar updates during aggregation
✓ Multiple output resolutions available after aggregation
```

#### Unit Tests Required

- `aggregation.test.js` - Mean, median, percentiles, edge cases
- `interpolation.test.js` - Bilinear weights, IDW calculations

---

### Stage 7: Downloads Page & Polish (Week 6-7)

**Goal:** Complete Downloads page and final polish.

#### Tasks

| # | Task | Files | Depends On |
|---|------|-------|------------|
| 7.1 | Create Downloads page layout | `js/components/downloads/downloads-page.js` | Stage 1 |
| 7.2 | Implement job card component | `js/components/downloads/job-card.js` | 7.1 |
| 7.3 | Add progress bar for active downloads | `js/components/downloads/job-card.js` | Stage 5 |
| 7.4 | Implement aggregation trigger UI | `js/components/downloads/job-card.js` | Stage 6 |
| 7.5 | Add aggregation progress display | `js/components/downloads/job-card.js` | 6.8 |
| 7.6 | Implement download dropdown (hourly, daily, monthly) | `js/components/downloads/job-actions.js` | Stage 6 |
| 7.7 | Add storage age indicators | `js/components/downloads/job-card.js` | - |
| 7.8 | Implement job removal | `js/components/downloads/job-actions.js` | Stage 3 |
| 7.9 | Add error display and retry | `js/components/downloads/job-card.js` | 5.8 |
| 7.10 | Implement session recovery on page load | `js/app.js` | 5.7 |
| 7.11 | Mobile responsive polish | `css/*.css` | All |
| 7.12 | Cross-browser testing | - | All |
| 7.13 | Performance optimization | - | All |

#### Deliverables

- [ ] Complete Downloads page with all job states
- [ ] Aggregation trigger and progress
- [ ] Download buttons for all output formats
- [ ] Session recovery working
- [ ] Mobile-friendly layout

#### Acceptance Criteria

```
✓ All job states displayed correctly
✓ Aggregation can be triggered after download complete
✓ Multiple CSV formats downloadable
✓ Storage age warnings display correctly
✓ Works on mobile (basic functionality)
✓ Works in Chrome, Firefox, Safari, Edge
```

---

## 5. Module Dependencies

### Dependency Graph

```
                    app.js
                       │
         ┌─────────────┼─────────────┐
         │             │             │
      router.js     state.js    config-loader.js
         │             │             │
         │        ┌────┴────┐        │
         │        │         │        │
    components/  storage/  services/
         │        │         │
         │    ┌───┴───┐     │
         │    │       │     │
         │   db.js  stores  │
         │           │      │
         │           │      │
         └───────────┴──────┴───────────────┐
                                            │
                                      download-manager.js
                                            │
                          ┌─────────────────┼─────────────────┐
                          │                 │                 │
                    opendap.js      chunk-manager.js    csv-generator.js
                                            │
                                    grid-lookup.js
                                            │
                                ┌───────────┼───────────┐
                                │           │           │
                            kdbush    geometry.js   dates.js
```

### Module Responsibilities

| Module | Responsibility | Dependencies |
|--------|---------------|--------------|
| `app.js` | Bootstrap, initialization | router, state, config-loader |
| `router.js` | Hash-based page routing | - |
| `state.js` | Global reactive state | - |
| `config-loader.js` | Fetch and cache config JSON | - |
| `db.js` | IndexedDB connection management | - |
| `jobs-store.js` | Job CRUD, state transitions | db.js |
| `chunks-store.js` | Chunk storage/retrieval | db.js |
| `opendap.js` | URL construction, fetch, parse | - |
| `grid-lookup.js` | KD-tree, point classification | kdbush, geometry.js |
| `chunk-manager.js` | Clustering, chunking plan | grid-lookup.js, dates.js |
| `download-manager.js` | Download orchestration | opendap.js, chunk-manager.js, stores |
| `csv-generator.js` | CSV/metadata file generation | chunks-store.js, dates.js |
| `aggregation-worker.js` | Aggregation computation (Web Worker) | - |

---

## 6. Testing Strategy

### 6.1 Unit Test Coverage

| Area | Test File | Key Test Cases |
|------|-----------|----------------|
| **Time zones** | `dates.test.js` | Brisbane offset, DST handling, time index calculation |
| **Grid lookup** | `grid-lookup.test.js` | Inside cell, on land, outside grid, botz validation |
| **Interpolation** | `interpolation.test.js` | Bilinear weights, IDW weights, edge cases |
| **Aggregation** | `aggregation.test.js` | Mean, median, percentiles, NaN handling |
| **Clustering** | `clustering.test.js` | Nearby sites grouped, distant sites separated |
| **OpenDAP parsing** | `opendap-parser.test.js` | Valid response, malformed response, NaN values |
| **Storage layer** | `storage.test.js` | Database operations, CRUD, state transitions, persistence |

**Note:** Browser refresh persistence must be tested manually via DevTools (Application → IndexedDB).

### 6.2 Test Data Fixtures

Place in `test/fixtures/`:

| Fixture | Source |
|---------|--------|
| `sample-opendap-response.txt` | Download actual response from THREDDS |
| `sample-grid-lat.json` | Subset of latitude grid |
| `sample-grid-lon.json` | Subset of longitude grid |
| `sample-grid-botz.json` | Subset of bathymetry grid |
| `known-sites.json` | Sites with known grid indices for verification |

### 6.3 Browser Test Runner

Create `test/test-runner.html`:

```html
<!DOCTYPE html>
<html>
<head>
    <title>eReefs Extraction Tool - Tests</title>
    <style>
        .pass { color: green; }
        .fail { color: red; }
        pre { background: #f5f5f5; padding: 1em; }
    </style>
</head>
<body>
    <h1>Unit Tests</h1>
    <div id="results"></div>
    <script type="module">
        import { runTests } from './test-framework.js';
        import './unit/dates.test.js';
        import './unit/grid-lookup.test.js';
        // ... other test files
        
        runTests(document.getElementById('results'));
    </script>
</body>
</html>
```

### 6.4 Simple Test Framework

Create a minimal test framework (no external dependencies):

```javascript
// test/test-framework.js
const tests = [];
const results = { passed: 0, failed: 0 };

export function describe(name, fn) {
    // Suite definition with lifecycle hooks
}

export function it(name, fn) {
    // Individual test case
}

// Lifecycle hooks
export function before(fn) { /* Run once before all tests in suite */ }
export function after(fn) { /* Run once after all tests in suite */ }
export function beforeEach(fn) { /* Run before each test */ }
export function afterEach(fn) { /* Run after each test */ }

export function expect(actual) {
    return {
        toBe(expected) { /* Strict equality */ },
        toEqual(expected) { /* Deep equality via JSON */ },
        toBeCloseTo(expected, precision) { /* Numeric approximation */ },
        toBeDefined() { /* Not undefined */ },
        toBeNull() { /* Null check */ },
        toBeTruthy() { /* Truthy check */ },
        toBeFalsy() { /* Falsy check */ },
        toBeGreaterThan(expected) { /* Numeric comparison */ },
        toBeLessThan(expected) { /* Numeric comparison */ },
        toContain(item) { /* Array/string contains */ },
        toThrow() { /* Function throws error */ }
    };
}

export async function runTests(container) {
    // Execute all tests with lifecycle hooks and error handling
}
```

---

## 7. Development Workflow

### 7.1 Local Development

```bash
# Start local server (choose one)
python -m http.server 8080
# or
npx serve
# or use VS Code Live Server

# Open browser
http://localhost:8080
```

### 7.2 Testing During Development

1. Open `http://localhost:8080/test/test-runner.html`
2. Check console for errors
3. Run tests after each significant change

### 7.3 CORS During Development

THREDDS requests may fail due to CORS. Options:

1. Use browser extension to disable CORS (development only)
2. Use local proxy server
3. Test with cached fixture data

### 7.4 Git Workflow

```bash
# Feature branches
git checkout -b feature/stage-1-foundation
git checkout -b feature/stage-2-services
# etc.

# Commit guidelines
git commit -m "feat(wizard): implement step 1 site import"
git commit -m "fix(opendap): handle NaN values in response"
git commit -m "test(dates): add timezone edge cases"
```

---

## 8. Implementation Hints for Agents

### 8.1 General Guidelines

1. **Read the specification first** - Each component has detailed spec in the numbered documents
2. **Use native ES modules** - All imports/exports use ES module syntax
3. **No build step** - Files run directly in browser
4. **Test early** - Write unit tests alongside implementation
5. **Keep state simple** - Use a single state object, not complex reactive system

### 8.2 State Management Pattern

```javascript
// js/state.js
const state = {
    currentPage: 'landing',
    wizard: {
        currentStep: 1,
        sites: [],
        model: null,
        variables: [],
        depths: [],
        dateRange: { start: null, end: null },
        interpolation: 'nearest'
    },
    jobs: [],
    config: null
};

const listeners = new Set();

export function getState() {
    return state;
}

export function setState(path, value) {
    // Set nested property by path (e.g., 'wizard.currentStep')
    const parts = path.split('.');
    let obj = state;
    for (let i = 0; i < parts.length - 1; i++) {
        obj = obj[parts[i]];
    }
    obj[parts[parts.length - 1]] = value;
    notifyListeners();
}

export function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

function notifyListeners() {
    listeners.forEach(fn => fn(state));
}
```

### 8.3 Component Pattern

Components are functions that return DOM elements and manage their own state:

```javascript
// js/components/wizard/step-sites.js
export function StepSites(container, { onNext }) {
    const element = document.createElement('div');
    element.className = 'step-sites';
    element.innerHTML = `
        <h2>Step 1: Select Sites</h2>
        <div class="map-container" id="sites-map"></div>
        <div class="import-panel">
            <input type="file" accept=".csv" id="csv-import" />
        </div>
        <table class="sites-table" id="sites-table"></table>
        <button id="next-btn" disabled>Next Step</button>
    `;
    
    // Initialize map after element is in DOM
    container.appendChild(element);
    initMap(element.querySelector('#sites-map'));
    
    // Event handlers
    element.querySelector('#csv-import').addEventListener('change', handleCsvImport);
    element.querySelector('#next-btn').addEventListener('click', onNext);
    
    return element;
}
```

### 8.4 IndexedDB Pattern

```javascript
// js/storage/db.js
const DB_NAME = 'ereefsExtractor';
const DB_VERSION = 1;

let dbPromise = null;

export function getDb() {
    if (!dbPromise) {
        dbPromise = new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);
            
            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);
            
            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                
                // Jobs store
                if (!db.objectStoreNames.contains('jobs')) {
                    const jobsStore = db.createObjectStore('jobs', { keyPath: 'jobId' });
                    jobsStore.createIndex('status', 'status', { unique: false });
                    jobsStore.createIndex('createdTimestamp', 'createdTimestamp', { unique: false });
                }
                
                // Chunks store
                if (!db.objectStoreNames.contains('chunks')) {
                    const chunksStore = db.createObjectStore('chunks', { keyPath: 'chunkId', autoIncrement: true });
                    chunksStore.createIndex('jobId', 'jobId', { unique: false });
                    chunksStore.createIndex('jobId_chunkIndex', ['jobId', 'chunkIndex'], { unique: true });
                }
            };
        });
    }
    return dbPromise;
}
```

### 8.5 Web Worker Communication

```javascript
// Main thread - js/services/aggregation-service.js
export function computeAggregation(jobId, period, statistics) {
    return new Promise((resolve, reject) => {
        const worker = new Worker('/js/workers/aggregation-worker.js', { type: 'module' });
        
        worker.onmessage = (e) => {
            if (e.data.type === 'progress') {
                // Update UI progress
                updateAggregationProgress(jobId, e.data.percent);
            } else if (e.data.type === 'complete') {
                resolve(e.data.result);
                worker.terminate();
            } else if (e.data.type === 'error') {
                reject(new Error(e.data.message));
                worker.terminate();
            }
        };
        
        worker.postMessage({ jobId, period, statistics });
    });
}

// Worker - js/workers/aggregation-worker.js
self.onmessage = async (e) => {
    const { jobId, period, statistics } = e.data;
    
    try {
        // Fetch chunks from IndexedDB (workers can access IndexedDB)
        const chunks = await getChunksForJob(jobId);
        const total = chunks.length;
        
        for (let i = 0; i < chunks.length; i++) {
            // Process chunk
            await processChunk(chunks[i], period, statistics);
            
            // Report progress
            self.postMessage({
                type: 'progress',
                percent: Math.round((i + 1) / total * 100)
            });
        }
        
        self.postMessage({ type: 'complete', result: aggregatedData });
    } catch (error) {
        self.postMessage({ type: 'error', message: error.message });
    }
};
```

### 8.6 Leaflet Map Setup

```javascript
// js/components/wizard/step-sites.js
function initMap(container) {
    const map = L.map(container).setView([-18.5, 147], 6);
    
    // eAtlas basemap
    L.tileLayer.wms('https://maps.eatlas.org.au/maps/gwc/service/wms', {
        layers: 'ea-be:World_Bright-Earth-e-Atlas-basemap',
        format: 'image/jpeg',
        transparent: false,
        version: '1.1.1',
        tiled: true,
        attribution: '© eAtlas'
    }).addTo(map);
    
    // Add GBR4 boundary
    fetch('/assets/data/GBR4_boundary.json')
        .then(r => r.json())
        .then(geojson => {
            L.geoJSON(geojson, {
                style: {
                    color: '#003d5c',
                    weight: 2,
                    fillOpacity: 0.05
                }
            }).addTo(map);
        });
    
    return map;
}
```

### 8.7 Key Algorithms Reference

**Time Index Calculation (Australia/Brisbane):**
```javascript
// Brisbane is UTC+10, no DST
function dateToTimeIndex(dateStr, modelTimeUnits) {
    // modelTimeUnits = "hours since 1990-01-01 00:00:00"
    const baseDate = new Date('1990-01-01T00:00:00+10:00');
    const targetDate = new Date(dateStr + 'T00:00:00+10:00');
    const hoursDiff = (targetDate - baseDate) / (1000 * 60 * 60);
    return Math.floor(hoursDiff);
}
```

**Bilinear Interpolation Weights:**
```javascript
function bilinearWeights(lat, lon, cell) {
    // cell has corners: c00, c10, c01, c11
    // Calculate u, v position within cell (0-1)
    // This requires solving inverse bilinear for curvilinear grids
    // Simplified for approximately rectangular cells:
    const u = (lon - cell.c00.lon) / (cell.c10.lon - cell.c00.lon);
    const v = (lat - cell.c00.lat) / (cell.c01.lat - cell.c00.lat);
    
    return {
        w00: (1 - u) * (1 - v),
        w10: u * (1 - v),
        w01: (1 - u) * v,
        w11: u * v
    };
}
```

**IDW Weights:**
```javascript
function idwWeights(point, neighbours, power = 2) {
    const distances = neighbours.map(n => 
        Math.sqrt((point.lat - n.lat) ** 2 + (point.lon - n.lon) ** 2)
    );
    
    const invDistances = distances.map(d => 1 / Math.pow(d, power));
    const sum = invDistances.reduce((a, b) => a + b, 0);
    
    return invDistances.map(w => w / sum);
}
```

### 8.8 Error Handling Patterns

```javascript
// Always use try-catch for async operations
async function fetchChunk(params) {
    try {
        const url = constructOPeNDAPUrl(params);
        const response = await fetchWithRetry(url);
        return parseAsciiResponse(response, params.timeStart);
    } catch (error) {
        // Log error with context
        console.error('[Chunk Fetch Error]', {
            chunk: params.chunkIndex,
            error: error.message
        });
        
        // Update job state
        await updateJobError(params.jobId, {
            chunkIndex: params.chunkIndex,
            message: error.message,
            timestamp: Date.now()
        });
        
        throw error; // Re-throw for caller to handle
    }
}
```

### 8.9 Files That Should Be Implemented Together

Some files have tight coupling and should be implemented in the same session:

1. **Storage layer:** `db.js`, `jobs-store.js`, `chunks-store.js`
2. **Grid services:** `grid-lookup.js`, `geometry.js`
3. **Download pipeline:** `chunk-manager.js`, `download-manager.js`
4. **Wizard steps:** Implement sequentially (step 1 → step 2 → etc.)

### 8.10 Configuration File Format

Ensure agents understand the configuration structure:

```javascript
// Expected config/models.json structure
{
    "models": [
        {
            "id": "gbr1_hydro_v2",
            "name": "GBR1 Hydro v2",
            "status": "active",
            "opendap": {
                "endpoint": "https://thredds.nci.org.au/thredds/dodsC/...",
                "asciiSupported": true
            },
            "time": {
                "startDate": "2014-12-01",
                "endDate": "2024-01-17",
                "timeZone": "Australia/Brisbane",
                "units": "hours since 1990-01-01 00:00:00"
            },
            "depths": {
                "values": [-0.5, -2.35, -5.35, ...],
                "dimension": "k",
                "coordVar": "zc"
            },
            "variables": [
                {
                    "id": "temp",
                    "name": "Temperature",
                    "depthDependent": true,
                    "units": "degrees C"
                }
            ]
        }
    ]
}
```

### 8.11 Implementation Guidance

**Key considerations when implementing this design:**

#### GeoJSON Boundary Files

The GBR4 boundary file is a **FeatureCollection containing MultiPolygon features**, not a simple Polygon geometry. When implementing point-in-polygon checks:
- Don't assume direct access to a single polygon's coordinates
- Iterate through features in the collection
- For MultiPolygon types, check each polygon's outer ring
- Be defensive: check for structure before accessing nested properties

**Coordinate order:** GeoJSON uses [lon, lat] order, but function parameters may differ. Establish a convention early and document it clearly.

#### Wizard Step Component Lifecycle

If caching step components for navigation efficiency:
- Remember that clearing container innerHTML removes elements from DOM but preserves component references
- When re-displaying a cached component, re-validate state and update UI accordingly (e.g., button enabled/disabled state)
- Consider whether validation callbacks need to be re-triggered
- Document the component lifecycle: creation → display → hide → re-display

**Alternative approach:** Don't cache components—recreate them on each navigation. Simpler but may lose transient UI state.

#### Leaflet Map Z-Index

Leaflet applies internal z-index values (400+) to tile panes and controls by default. For sticky headers or overlays:
- Set explicit z-index on the map container to establish a stacking context
- Consider overriding Leaflet's internal pane z-index values if needed
- Test scroll behavior early to catch layering issues
- Use CSS custom properties for z-index values to maintain consistency

#### Visual Feedback for Slow Operations

File input dialogs and other OS-level interactions can take seconds to appear with no browser-level feedback:
- Use CSS `:active` pseudo-class to provide immediate click feedback
- Small transforms (1px downward shift) can signal button press
- Consider this for any operation that triggers OS dialogs or has network latency

#### Flexible Layout Patterns

When conditionally showing/hiding sibling elements (e.g., Back/Next buttons):
- Avoid `justify-content: space-between` if one element may be hidden
- Use `justify-content: flex-end` with `margin-right: auto` on the left element
- This keeps right-aligned elements stable when left elements toggle visibility

#### Step Indicator Visual Design

The step indicator should clearly show progress without ambiguity:
- Completed steps should remain identifiable by their step number
- Avoid replacing numbers with symbols (checkmarks) that may be harder to read
- Use color and weight to distinguish active/completed/future states
- Ensure adequate color contrast for accessibility

#### Step 4 Validation Architecture

Site validation in Step 4 uses a comprehensive workflow:
- **On step entry:** Check validation cache before fetching grids
- **Progress reporting:** Use requestAnimationFrame batching for batches of 100 sites
- **Cache key:** Combination of modelId + site hash + depths array
- **Validation result structure:** Includes full download data (grid indices, weights, method)
- **No re-validation during download:** Classification computed once in Step 4, stored in job

**Validation map:**
- Use Leaflet CircleMarkers (not regular Markers) for performance with many sites
- Color code by status: green (inside), orange (extrapolate), red (outside)
- Grey markers during validation, yellow border for depth warnings
- Paginate table at 100 rows for responsive UI with large datasets

**Cache invalidation triggers:**
- Model change (different grid)
- Site modifications (add/remove/edit coordinates)
- Depth selection change (affects depth validation)

---

## Related Documents

- [00-index.md](00-index.md) - Specification index
- [01-architecture-overview.md](01-architecture-overview.md) - System architecture
- [02-ui-ux-specification.md](02-ui-ux-specification.md) - UI specifications
- [03-configuration-schema.md](03-configuration-schema.md) - Configuration format
- [04-data-processing.md](04-data-processing.md) - Data processing algorithms
- [05-storage-recovery.md](05-storage-recovery.md) - Storage and persistence
- [06-output-specification.md](06-output-specification.md) - Output formats
- [10-implementation-tracker.md](10-implementation-tracker.md) - Live implementation progress tracking
- [/.github/copilot-instructions.md](../../.github/copilot-instructions.md) - Instructions for AI coding agents

---

**Status:** Ready for implementation
