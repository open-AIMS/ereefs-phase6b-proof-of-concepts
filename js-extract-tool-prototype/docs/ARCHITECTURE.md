# eReefs Data Extraction Tool - Architectural Documentation

**Version:** 1.0  
**Last Updated:** February 11, 2026  
**Target Audience:** New developers joining the project

---

## Table of Contents

1. [System Overview](#1-system-overview)
2. [Architecture Principles](#2-architecture-principles)
3. [Technology Stack](#3-technology-stack)
4. [High-Level Architecture](#4-high-level-architecture)
5. [Directory Structure](#5-directory-structure)
6. [Component Architecture](#6-component-architecture)
7. [Data Flow](#7-data-flow)
8. [Storage Layer](#8-storage-layer)
9. [Key User Workflows](#9-key-user-workflows)
10. [Module Dependencies](#10-module-dependencies)
11. [Getting Started](#11-getting-started)

---

## 1. System Overview

### What is it?

A browser-based, single-page JavaScript application that extracts point-based time series data from eReefs environmental models via OpenDAP. All processing happens **client-side**—no backend server required beyond NCI THREDDS.

### Key Capabilities

- **Data Extraction**: Fetch environmental data (temperature, salinity, currents, etc.) from eReefs models at specific geographic locations
- **Spatial Processing**: Interpolate data from model grids to user-specified sites using bilinear interpolation
- **Temporal Aggregation**: Compute daily/monthly statistics from hourly data
- **Chunk-based Downloads**: Split large requests into manageable chunks with resume capability
- **Browser Persistence**: Store jobs and data in IndexedDB to survive page refreshes

### Why Browser-Based?

**Replaces** an existing AWS-backed system with:

- Zero server costs (static hosting only)
- Complete data privacy (no data leaves browser except to OpenDAP source)
- Instant deployment via GitHub Pages
- No authentication or user management complexity

---

## 2. Architecture Principles

### Core Design Principles

**Clarity**

- Clear visual hierarchy and step-by-step wizard
- Honest about browser limitations (storage quotas, download times)
- Explicit about job lifecycle and data retention

**Resilience**

- Chunked downloads resume after network failures
- IndexedDB persistence survives browser refreshes
- Graceful degradation when features unavailable

**Performance**

- Spatial clustering reduces requests
- Temporal chunking aligns with daily boundaries  
- Web Workers for CPU-intensive operations (aggregation, interpolation)
- Progress feedback for long-running operations

**No Server Dependencies**

- All business logic runs in browser
- Configuration driven (no hard-coded model knowledge)
- Pure ES6 modules (no build step required)

---

## 3. Technology Stack

### Core Technologies

```text
┌─────────────────────────────────────────────────┐
│            CLIENT-SIDE STACK                    │
├─────────────────────────────────────────────────┤
│ • Pure JavaScript (ES6+ modules)                │
│ • CSS3 with custom properties                   │
│ • IndexedDB (client-side persistence)           │
│ • Web Workers (background processing)           │
├─────────────────────────────────────────────────┤
│            EXTERNAL DEPENDENCIES                │
├─────────────────────────────────────────────────┤
│ • Leaflet 1.9.4 (maps) - CDN only               │
│ • kdbush (spatial indexing) - CDN only          │
├─────────────────────────────────────────────────┤
│            DATA SOURCE                          │
├─────────────────────────────────────────────────┤
│ • NCI THREDDS OpenDAP (ASCII format)            │
│ • CC BY 4.0 licensed eReefs model outputs       │
└─────────────────────────────────────────────────┘
```

**No Framework, No Build**

- Vanilla JavaScript only
- Direct ES6 module imports
- Served from any static HTTP server
- Browser requirements: Chrome 90+, Firefox 88+, Safari 14+, Edge 90+

---

## 4. High-Level Architecture

### System Context Diagram

```text
┌──────────────────────────────────────────────────────────────┐
│                        USER'S BROWSER                        │
│                                                              │
│  ┌─────────────────────────────────────────────────────┐     │
│  │         eReefs Data Extraction Tool (SPA)           │     │
│  │                                                     │     │
│  │  ┌─────────────┐  ┌──────────────┐  ┌───────────┐   │     │
│  │  │   Wizard    │  │   Download   │  │  Storage  │   │     │
│  │  │     UI      │  │   Manager    │  │(IndexedDB)│   │     │
│  │  └──────┬──────┘  └──────┬───────┘  └─────┬─────┘   │     │
│  │         │                │                │         │     │
│  │         └────────┬───────┴────────────────┘         │     │
│  │                  │                                  │     │
│  │          ┌───────▼────────┐                         │     │
│  │          │   OpenDAP      │                         │     │
│  │          │   Service      │                         │     │
│  │          └───────┬────────┘                         │     │
│  └──────────────────┼──────────────────────────────────┘     │
│                     │                                        │
└─────────────────────┼────────────────────────────────────────┘
                      │ HTTPS Requests (CORS)
                      ▼
          ┌───────────────────────┐
          │   NCI THREDDS Server  │
          │  (OpenDAP Endpoint)   │
          │                       │
          │  • GBR4 4km model     │
          │  • GBR1 1km model     │
          └───────────────────────┘
```

### Application Architecture (3-Layer)

```text
┌─────────────────────────────────────────────────────────────┐
│                    PRESENTATION LAYER                       │
│  (UI Components, Wizards, Download Manager)                 │
├─────────────────────────────────────────────────────────────┤
│ • Landing Page       • Wizard (4 steps)   • Downloads Page  │
│ • Header/Navigation  • Job Cards          • Progress Bars   │
└────────────┬────────────────────────────────────────────────┘
             │
┌────────────▼────────────────────────────────────────────────┐
│                    BUSINESS LOGIC LAYER                     │
│  (Services, State Management, Data Processing)              │
├─────────────────────────────────────────────────────────────┤
│ • Config Loader      • Chunking           • CSV Generator   │
│ • Grid Service       • Download Manager   • Aggregation     │
│ • OpenDAP Client     • Interpolation      • State Manager   │
└────────────┬────────────────────────────────────────────────┘
             │
┌────────────▼────────────────────────────────────────────────┐
│                      DATA LAYER                             │
│  (IndexedDB Stores, Configuration Files)                    │
├─────────────────────────────────────────────────────────────┤
│ • Jobs Store         • Chunks Store       • Aggregations    │
│ • Models Config      • Variables Config   • Grid Tiles      │
└─────────────────────────────────────────────────────────────┘
```

---

## 5. Directory Structure

```text
js-extract-tool-prototype/
├── index.html                        # Main entry point (SPA)
├── pages/
│   └── downloads.html                # Standalone downloads page
│
├── js/
│   ├── app.js                        # Application bootstrap
│   ├── router.js                     # Hash-based routing
│   ├── state.js                      # Global state management
│   │
│   ├── components/                   # UI Components
│   │   ├── header.js                 # Global header
│   │   ├── navigation.js             # Side navigation
│   │   ├── landing/
│   │   │   └── landing-page.js       # Landing page component
│   │   ├── wizard/
│   │   │   ├── wizard.js             # Wizard controller
│   │   │   ├── step-sites.js         # Step 1: Sites input
│   │   │   ├── step-variables.js     # Step 2: Variable selection
│   │   │   ├── step-options.js       # Step 3: Options/depths
│   │   │   └── step-review.js        # Step 4: Review + validation
│   │   └── downloads/
│   │       ├── downloads-page.js     # Downloads page layout
│   │       ├── job-card.js           # Job status card
│   │       └── job-actions.js        # Download/retry/remove actions
│   │
│   ├── services/                     # Business Logic
│   │   ├── config-loader.js          # Load models/variables config
│   │   ├── grid-lookup.js            # Grid data lookup and validation
│   │   ├── opendap.js                # OpenDAP client (fetch + parse)
│   │   ├── chunk-manager.js          # Create chunking plans
│   │   ├── download-manager.js       # Orchestrate downloads
│   │   ├── csv-generator.js          # Generate output CSVs
│   │   └── aggregation-service.js    # Compute daily/monthly stats
│   │
│   ├── storage/                      # Data Persistence
│   │   ├── db.js                     # IndexedDB wrapper
│   │   ├── jobs-store.js             # Job CRUD operations
│   │   ├── chunks-store.js           # Chunk storage/retrieval
│   │   └── aggregations-store.js     # Aggregation storage
│   │
│   ├── workers/
│   │   └── aggregation-worker.js     # Web Worker for aggregation
│   │
│   └── utils/
│       ├── dates.js                  # Date utilities
│       ├── csv-parser.js             # CSV import parsing
│       └── geometry.js               # Point-in-polygon, etc.
│
├── css/
│   ├── variables.css                 # CSS custom properties
│   ├── reset.css                     # CSS reset
│   ├── layout.css                    # Page layout
│   ├── components.css                # Component styles
│   ├── wizard.css                    # Wizard styles
│   ├── downloads.css                 # Downloads page styles
│   └── map.css                       # Map styles
│
├── config/
│   └── models.json                   # Model definitions (GBR4, GBR1)
│
├── assets/
│   ├── images/                       # Logos, icons, banner
│   ├── videos/                       # Tutorial videos
│   └── data/
│       └── GBR4_boundary.json        # Model boundary polygon
│
├── specs/                            # Detailed specifications
│   ├── 00-index.md                   # Specification index
│   ├── 01-architecture-overview.md   # This style of document
│   ├── 02-ui-ux-specification.md     # UI wireframes
│   ├── 03-configuration-schema.md    # Config file schemas
│   ├── 04-data-processing.md         # OpenDAP + algorithms
│   ├── 05-storage-recovery.md        # IndexedDB schemas
│   ├── 06-output-specification.md    # CSV formats
│   ├── 07-visual-assets.md           # Branding + styles
│   ├── 08-preprocessing-tools.md     # Grid tile generation
│   ├── 09-implementation-plan.md     # 7-stage roadmap
│   ├── 10-implementation-tracker.md  # Historical progress
│   ├── 11-debug-tracker.md           # Current bugs
│   └── bugs/                         # Detailed bug reports
│       └── BUG-XXX.md
│
└── test/
    ├── unit/                         # Unit tests
    ├── integration/                  # Integration tests
    └── test-framework.js             # Minimal test runner
```

---

## 6. Component Architecture

### Wizard Flow (4 Steps)

```text
┌──────────────────────────────────────────────────────────────┐
│                      WIZARD CONTROLLER                       │
│                    (wizard/wizard.js)                        │
│                                                              │
│  Navigation: Back/Next buttons, Step indicator               │
│  State: Manages wizard.currentStep, validates transitions    │
└───────┬──────────────────────────────────────────────────────┘
        │
        │  Renders current step
        │
   ┌────▼─────────────────────────────────────────────────────┐
   │                                                          │
┌──▼───────────┐   ┌──────────────┐  ┌──────────────┐   ┌─────▼─────┐
│   STEP 1     │   │   STEP 2     │  │   STEP 3     │   │  STEP 4   │
│   Sites      │─▶│  Variables   │─▶│   Options    │─▶│  Review   │
└──────────────┘   └──────────────┘  └──────────────┘   └───────────┘
│                │                 │                 │
│ • Map          │ • Model cards   │ • Date range    │ • Validation│
│ • CSV upload   │ • Var checklist │ • Depths        │ • Map/table │
│ • Site table   │                 │ • Interp opts   │ • Submit    │
└────────────────┘└────────────────┘└────────────────┘ └───────────┘
```

### Download Manager Architecture

```text
┌─────────────────────────────────────────────────────────────┐
│                    DOWNLOADS PAGE                           │
│                 (downloads-page.js)                         │
│                                                             │
│  • Load all jobs from IndexedDB                             │
│  • Auto-resume in-progress jobs                             │
│  • Subscribe to state changes for live updates              │
└─────────────┬───────────────────────────────────────────────┘
              │
              │  Renders job cards
              │
   ┌──────────▼────────────────────────────────────────┐
   │                JOB CARD                           │
   │            (job-card.js)                          │
   │                                                   │
   │  ┌──────────────────────────────────────────┐     │
   │  │  Job Metadata                            │     │
   │  │  • Model, sites count, variables         │     │
   │  │  • Date range, temporal resolution       │     │
   │  └──────────────────────────────────────────┘     │
   │                                                   │
   │  ┌──────────────────────────────────────────┐     │
   │  │  Status & Progress                       │     │
   │  │  • Status badge (pending/downloading/...)│     │
   │  │  • Progress bar (if downloading)         │     │
   │  │  • Storage age indicator                 │     │
   │  └──────────────────────────────────────────┘     │
   │                                                   │
   │  ┌──────────────────────────────────────────┐     │
   │  │  Actions                                 │     │
   │  │  • Download CSV (hourly/daily/monthly)   │     │
   │  │  • Generate aggregation                  │     │
   │  │  • Retry (if failed)                     │     │
   │  │  • Remove                                │     │
   │  └──────────────────────────────────────────┘     │
   └───────────────────────────────────────────────────┘
```

---

## 7. Data Flow

### Extraction Job Lifecycle

```text
┌─────────────────────────────────────────────────────────────┐
│                 JOB LIFECYCLE STATES                        │
└─────────────────────────────────────────────────────────────┘

PENDING ──────────────────────────────────────────┐
  │                                               │
  │ User submits wizard                           │
  │ startDownload() called                        │
  │                                               │
  ▼                                               │
DOWNLOADING <─────────────────────────────┐       │
  │                            (resume)   │       │
  │ Chunks download sequentially          │       │
  │ Progress updates to IndexedDB         │       │
  │                                       │       │
  ├──► [Network error] ───────────────────┤       │
  │                                               │ (cancel)
  │ All chunks complete                           │
  │                                               │
  ▼                                               │
COMPLETED                                         │
  │                                               │
  │ User triggers aggregation (optional)          │
  │                                               │
  ▼                                               │
AGGREGATING                                       │
  │                                               │
  │ Web Worker computes stats                     │
  │                                               │
  ▼                                               │
COMPLETED (with aggregations)                     │
  │                                               │
  │ User downloads CSV                            │
  │ User removes job                              │
  │                                               │
  ▼                                               ▼
FAILED/CANCELLED ────────────────────────> [Deleted]
  │
  │ (retry)
  │
  └───────────────────────────────────────────────┘
```

### Data Extraction Flow

```text
┌──────────────────────────────────────────────────────────────┐
│ 1. JOB CREATION                                              │
└───────────────┬──────────────────────────────────────────────┘
                │
                │  User submits wizard
                │
                ▼
    ┌───────────────────────────┐
    │  Create Job (IndexedDB)   │
    │  - Generate jobId         │
    │  - Store config           │
    │  - Status: PENDING        │
    └───────────┬───────────────┘
                │
┌───────────────▼──────────────────────────────────────────────┐
│ 2. CHUNKING PLAN                                             │
└───────────────┬──────────────────────────────────────────────┘
                │
                │  chunk-manager.js
                │
         ┌──────▼──────────┐
         │ Spatial         │    • Group nearby sites (k-means)
         │ Clustering      │    • Max 50 sites per cluster
         └──────┬──────────┘    • Minimize request overhead
                │
         ┌──────▼──────────┐
         │ Temporal        │    • Align to daily boundaries
         │ Chunking        │    • Max 120 timesteps per chunk
         └──────┬──────────┘    • (~5 days hourly, 4 months daily)
                │
                ▼
    ┌───────────────────────────┐
    │  Chunk Plan Generated     │
    │  - spatialClusters[]      │
    │  - timeChunks[]           │
    │  - Total chunks count     │
    └───────────┬───────────────┘
                │
┌───────────────▼──────────────────────────────────────────────┐
│ 3. DOWNLOAD LOOP                                             │
└───────────────┬──────────────────────────────────────────────┘
                │
                │  download-manager.js (sequential)
                │
    ┌───────────▼───────────┐
    │  For each chunk:      │
    │                       │
    │  1. Build OpenDAP URL │──┐
    │  2. Fetch from THREDDS│  │
    │  3. Parse ASCII       │  │  opendap.js
    │  4. Transform data    │  │  (fetch + parse)
    │  5. Store to IndexedDB│  │
    └───────────┬───────────┘  │
                │              │
                │ (retry 3x    │
                │  on error)   │
                │              │
                ▼              │
    ┌───────────────────────┐  │
    │  Chunk Stored         │◄─┘
    │  - data: {...}        │
    │  - timestamps: []     │
    │  - downloadedAt       │
    └───────────┬───────────┘
                │
                │  Update job progress
                │
                ▼
┌───────────────────────────────────────────────────────────────┐
│ 4. JOB COMPLETION                                             │
└───────────────┬───────────────────────────────────────────────┘
                │
                │  All chunks downloaded
                │
                ▼
    ┌───────────────────────┐
    │  Update Job Status    │
    │  - COMPLETED          │
    │  - completedAt        │
    │  - progress: 100%     │
    └───────────┬───────────┘
                │
                │  User triggers download or aggregation
                │
                ▼
    ┌───────────────────────────────┐
    │  CSV Generation / Aggregation │
    │  (see section 7.3)            │
    └───────────────────────────────┘
```

### OpenDAP Request Flow

```text
┌─────────────────────────────────────────────────────────────┐
│                   REQUEST CONSTRUCTION                      │
└──────────────────┬──────────────────────────────────────────┘
                   │
                   ▼
          ┌──────────────────────────────────────────────────┐
          │  Build URL                                       │
          │                                                  │
          │  Base:                                           │
          │  https://thredds.nci.org.au/.../model.ncml.ascii │
          │                                                  │
          │  Variables:                                      │
          │  ?temp,salt                                      │
          │                                                  │
          │  Dimensions:                                     │
          │  [time_start:time_end]                           │
          │  [k_start:k_end]                                 │
          │  [j_start:j_end]                                 │
          │  [i_start:i_end]                                 │
          └────────┬─────────────────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────────────────┐
│                      FETCH (with retry)                     │
└──────────────────┬──────────────────────────────────────────┘
                   │
          ┌────────▼─────────┐
          │  fetch() call    │
          │  (CORS request)  │
          └────────┬─────────┘
                   │
                   │  Response (ASCII text)
                   │
                   ▼
          ┌───────────────────────────────────────┐
          │  Parse Response                       │
          │                                       │
          │  1. Split metadata/data on "-----"    │
          │  2. Extract variable blocks           │
          │  3. Parse dimensions                  │
          │  4. Parse array data (multi-dim)      │
          │  5. Reconstruct structure             │
          └────────┬──────────────────────────────┘
                   │
                   ▼
          ┌───────────────────────────────────────┐
          │  Transform to Chunk Format            │
          │                                       │
          │  variable → depth → site → [values]   │
          └────────┬──────────────────────────────┘
                   │
                   ▼
┌──────────────────────────────────────────────────────────────┐
│                   STORE TO INDEXEDDB                         │
└──────────────────────────────────────────────────────────────┘
```

---

## 8. Storage Layer

### IndexedDB Schema

```text
Database: ereefs-extraction-tool
Version: 1

┌──────────────────────────────────────────────────────────────┐
│                     OBJECT STORES                            │
├──────────────────────────────────────────────────────────────┤

┌─────────────────────────────────┐
│  Store: jobs                    │
│  Key: jobId (string UUID)       │
│  Indexes:                       │
│    - status                     │
│    - createdTimestamp           │
├─────────────────────────────────┤
│  Fields:                        │
│  • jobId                        │
│  • modelId                      │
│  • sites[]                      │
│  • variables[]                  │
│  • depths[]                     │
│  • dateStart / dateEnd          │
│  • temporalResolution           │
│  • status (enum)                │
│  • totalChunks                  │
│  • completedChunks[]            │
│  • failedChunks[]               │
│  • progress (0-1)               │
│  • createdTimestamp             │
│  • completedTimestamp           │
│  • error (if failed)            │
└─────────────────────────────────┘

┌─────────────────────────────────┐
│  Store: chunks                  │
│  Key: chunkId (auto-increment)  │
│  Indexes:                       │
│    - jobId                      │
│    - [jobId + chunkIndex]       │
├─────────────────────────────────┤
│  Fields:                        │
│  • chunkId                      │
│  • jobId                        │
│  • chunkIndex                   │
│  • timeStart / timeEnd          │
│  • spatialClusterIndex          │
│  • timestamps[]                 │
│  • data:                        │
│    {                            │
│      variableId: {              │
│        depth: {                 │
│          siteName: [values]     │
│        }                        │
│      }                          │
│    }                            │
│  • downloadedTimestamp          │
│  • durationMs                   │
└─────────────────────────────────┘

┌──────────────────────────────────┐
│  Store: aggregations             │
│  Key: aggregationId (compound)   │
│  Indexes:                        │
│    - jobId                       │
│    - [jobId + period]            │
├──────────────────────────────────┤
│  Fields:                         │
│  • aggregationId                 │
│  • jobId                         │
│  • period ('daily' | 'monthly')  │
│  • statistics[] (mean, median...)│
│  • data:                         │
│    {                             │
│      variableId: {               │
│        depth: {                  │
│          siteName: [             │
│            {                     │
│              startDateTime,      │
│              endDateTime,        │
│              mean, min, max...   │
│            }                     │
│          ]                       │
│        }                         │
│      }                           │
│    }                             │
│  • computedTimestamp             │
└──────────────────────────────────┘
```

### Job Status Enum

```javascript
JOB_STATUS = {
  PENDING: 'pending',           // Created, not started
  DOWNLOADING: 'downloading',   // Actively fetching chunks
  COMPLETED: 'completed',       // All chunks downloaded
  AGGREGATING: 'aggregating',   // Computing daily/monthly stats
  FAILED: 'failed',             // Unrecoverable error
  CANCELLED: 'cancelled'        // User cancelled
}
```

---

## 9. Key User Workflows

### Workflow 1: Create Extraction Job

```text
┌─────────────────────────────────────────────────────────────┐
│                   USER JOURNEY                              │
└─────────────────────────────────────────────────────────────┘

1. User lands on home page
   └─▶ Clicks "Start New Extraction"

2. STEP 1: Sites
   ├─▶ User uploads CSV with site names and coordinates
   │   OR
   └─▶ User clicks map to add sites manually
   
   Validation:
   • Sites must have unique names
   • Coordinates must be valid (lat/lon)
   • Sites inside GBR4/GBR1 boundary (checked)

3. STEP 2: Variables
   ├─▶ User selects model (GBR4 4km or GBR1 1km)
   └─▶ User checks desired variables
       (temp, salt, wind_speed, etc.)

4. STEP 3: Options
   ├─▶ User selects date range (start/end)
   ├─▶ User selects depths (if 3D variables selected)
   │   (surface, specific depths, or all depths)
   └─▶ Sets interpolation method (bilinear/nearest)

5. STEP 4: Review & Validate
   ├─▶ System fetches grid data from THREDDS
   ├─▶ Validates each site against grid
   │   • Inside grid → interpolate
   │   • Near coast → extrapolate (if enabled)
   │   • Outside grid → exclude
   └─▶ Displays map + table with validation results
   
   User reviews:
   • Green sites: OK
   • Orange sites: Extrapolated
   • Red sites: Outside grid (excluded)

6. Submit
   └─▶ Job created in IndexedDB
       └─▶ Redirected to Downloads page
           └─▶ Download starts automatically
```

### Workflow 2: Monitor & Download Results

```text
1. User navigates to Downloads page

2. Job Card displays:
   ├─▶ Job metadata (model, sites, variables, dates)
   ├─▶ Current status badge
   ├─▶ Progress bar (if downloading)
   │   • "Chunk 15 of 120"
   │   • "Estimated time: 8 minutes"
   └─▶ Storage age indicator
       • 🟢 Fresh (< 3 days)
       • 🟠 Download soon (3-7 days)
       • 🔴 At risk (> 7 days)

3. When completed:
   └─▶ Actions available:
       ├─▶ Download CSV (hourly data)
       ├─▶ Generate Aggregation
       │   ├─▶ Daily (mean, min, max, median, p5, p95)
       │   └─▶ Monthly (same statistics)
       ├─▶ Download Metadata (JSON)
       └─▶ Remove job

4. Aggregation workflow:
   ├─▶ User clicks "Generate Daily Aggregation"
   ├─▶ Web Worker computes stats in background
   ├─▶ Progress bar shows percentage
   └─▶ When complete:
       └─▶ "Download Daily CSV" option appears

5. Download:
   └─▶ Browser triggers file download
       • Filename: job_<modelId>_<timestamp>.csv
       • Format: Multi-column CSV with headers
```

### Workflow 3: Resume After Browser Refresh

```text
1. User has job downloading
2. User closes browser tab (accidentally or intentionally)
3. User reopens app later
   └─▶ Navigates to Downloads page
       └─▶ Page loads:
           ├─▶ Reads all jobs from IndexedDB
           ├─▶ Finds job with STATUS = DOWNLOADING
           └─▶ Auto-resumes download:
               ├─▶ Loads completed chunks list
               ├─▶ Identifies next chunk to download
               └─▶ Continues from where it left off
```

---

## 10. Module Dependencies

### Module Dependency Graph

```text
┌──────────────────────────────────────────────────────────────┐
│                        ENTRY POINT                           │
│                        app.js                                │
└────────────────┬─────────────────────────────────────────────┘
                 │
        ┌────────┴────────┐
        │                 │
   ┌────▼────┐      ┌────▼────────┐
   │ router  │      │ state.js    │
   │  .js    │      │             │
   └────┬────┘      └─────────────┘
        │                    ▲
        │                    │ (read/write)
        │                    │
┌───────▼────────────────────┴──────────────────────────────────────┐
│                       COMPONENTS                                  │
├───────────────────────────────────────────────────────────────────┤
│  header.js  navigation.js  landing-page.js                        │
│                                                                   │
│  wizard/wizard.js                     downloads-page.js           │
│       │                                    │                      │
│  ┌────┴─────┬────────────┬────────┐        ├────────────┐         │
│  │          │            │        │        │            │         │
│  step-    step-        step-    step-     job-card.js  job-       │
│  sites.js variables.js options  review.js              actions.js │
│                                                                   │
└───────┬───────────────────────┬────────────────┬──────────────────┘
        │                       │                │
┌───────▼───────────────────────▼────────────────▼─────────────┐
│                        SERVICES                              │
├──────────────────────────────────────────────────────────────┤
│  config-loader         grid-lookup          opendap          │
│  chunk-manager         download-manager    csv-generator     │
│  aggregation-service                                         │
└───────┬───────────────────────┬────────────────┬─────────────┘
        │                       │                │
┌───────▼───────────────────────▼────────────────▼─────────────┐
│                        STORAGE                               │
├──────────────────────────────────────────────────────────────┤
│  db.js (IndexedDB wrapper)                                   │
│  jobs-store.js  chunks-store.js  aggregations-store.js       │
└──────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────┐
│                       UTILITIES                              │
├──────────────────────────────────────────────────────────────┤
│  dates.js  csv-parser.js  geometry.js                        │
└──────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────┐
│                       WORKERS                                │
├──────────────────────────────────────────────────────────────┤
│  aggregation-worker.js  (runs in background thread)          │
└──────────────────────────────────────────────────────────────┘
```

### Key Dependency Rules

**Services Layer** ← **Components Layer**

- Components import and call service functions
- Services do not import components

**Storage Layer** ← **Services Layer**

- Services read/write to IndexedDB via storage modules
- Storage modules are pure data access (no business logic)

**State Management**

- `state.js` is a global singleton
- All modules can import and use `getState()` / `setState()`
- Components subscribe to state changes for reactivity

**Configuration**

- `config-loader.js` reads JSON files from `/config/`
- Models and variables are configuration-driven (no hard-coding)

---

## 11. Getting Started

### Development Setup

```bash
# Clone repository
git clone https://github.com/open-AIMS/ereefs-phase6b-proof-of-concepts.git
cd ereefs-phase6b-proof-of-concepts/js-extract-tool-prototype

# Start local server (Python 3)
python -m http.server 8080

# Open browser
http://localhost:8080
```

**No build step required**—just serve the files and open in a browser.

### Entry Points for New Developers

**Start Here:**

1. [../specs/01-architecture-overview.md](../specs/01-architecture-overview.md) - System architecture
2. [../specs/02-ui-ux-specification.md](../specs/02-ui-ux-specification.md) - UI wireframes
3. [../specs/11-debug-tracker.md](../specs/11-debug-tracker.md) - Current bugs/issues

**Code Exploration:**

- `js/app.js` - Application bootstrap
- `js/components/wizard/wizard.js` - Wizard controller
- `js/services/download-manager.js` - Download orchestration
- `js/storage/jobs-store.js` - Job persistence

**Testing:**
All testing is manual. Make changes, refresh browser, test in console.

### Key Constraints to Remember

✅ **DO:**

- Use vanilla JavaScript (ES6+ modules)
- Use CSS custom properties for theming
- Follow existing code patterns
- Check `../specs/` for detailed requirements

❌ **DON'T:**

- Add npm packages (CDN dependencies only)
- Introduce a build step (no bundlers)
- Hard-code model-specific logic (use config files)
- Use frameworks (React, Vue, etc.)

### Debugging

**Browser DevTools:**

- Open Console for JavaScript errors
- Check Application → IndexedDB to inspect stored data
- Network tab shows OpenDAP requests/responses

**Common Issues:**

- **CORS errors**: Check if THREDDS endpoint allows cross-origin requests
- **Quota exceeded**: IndexedDB storage limit reached (clear old jobs)
- **Parse errors**: OpenDAP response format changed or malformed

---

## Appendix: Glossary

**OpenDAP**: Open-source Project for a Network Data Access Protocol. Allows remote access to scientific datasets via HTTP.

**THREDDS**: Thematic Real-time Environmental Distributed Data Services. Server that provides access to NetCDF files via OpenDAP.

**eReefs**: Environmental information from the Great Barrier Reef. Provides hydrodynamic and biogeochemical model outputs.

**IndexedDB**: Browser-based NoSQL database for storing large amounts of structured data.

**Web Worker**: JavaScript running in a background thread, allowing CPU-intensive tasks without blocking UI.

**Bilinear Interpolation**: Method to estimate values at points between grid cells using weighted average of 4 nearest neighbours.

**Spatial Clustering**: Grouping nearby sites to minimize number of OpenDAP requests.

**Temporal Chunking**: Splitting time range into smaller pieces to avoid timeout and manage memory.

---

**For Questions:** Check [../specs/00-index.md](../specs/00-index.md) for complete specification index.
