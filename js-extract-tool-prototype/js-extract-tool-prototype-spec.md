# eReefs Browser Data Extraction Tool

Single Page Application UI Specification (Draft)

## 1. Purpose and Scope

This document defines the initial UI and interaction design for a browser based, single page JavaScript application that allows users to extract point based time series data directly from NCI THREDDS OPeNDAP services and compile the results locally into CSV files.

The application replaces an existing AWS backed system. All data extraction, progress tracking, persistence, and file generation occurs in the user’s browser. The application is anonymous, browser scoped, and hosted as a static site (for example on GitHub Pages).

This specification focuses on UI structure, user flows, and visible states. Detailed networking, parsing, and storage logic is assumed to follow the proven mechanisms from the JavaScript PoC.

---

## 2. Design Principles

The UI should feel familiar to existing eReefs users, preserving the overall visual language and header navigation of the current website, while clearly communicating the constraints of browser based processing and temporary storage.

Key principles are clarity, transparency, and resilience. Users should always understand what is downloading, how far along it is, whether it has failed, and what action is required next. The UI must encourage users to download completed data promptly, as browser storage is temporary and fragile.

---

## 3. Global Application Structure

The application is a single page application with three persistent UI regions:

1. **Global Header**
2. **Primary Workspace**
3. **Download Manager Panel** (global, always accessible)

### 3.1 Global Header

The header matches the existing eReefs site branding and navigation.

Elements:

* eReefs logo (left)
* Navigation links (right):

  * Home
  * About
  * Research
  * Outputs
  * Contact

These links navigate away from the application to the existing eReefs website. The data extraction tool itself is considered part of “Outputs” conceptually, but lives as its own page.

Below the header, the application title is shown:

“eReefs Data Extraction Tool”

---

## 4. Core User Concepts

### 4.1 Extraction Job

An extraction job represents a single logical request defined by:

* Sites (one or more point locations)
* Variables
* Depths
* Time range and time step
* Model / data collection
* User provided title
* System generated metadata

Each job produces exactly one CSV file.

Jobs may be:

* Pending
* Downloading
* Paused (implicit, for example browser refresh)
* Completed
* Failed
* Cancelled

### 4.2 Download Manager (Working Name)

The concept currently referred to as “My downloads” should be presented as a **Download Manager** or **Data Requests** panel.

Suggested names:

* Download Manager
* Data Requests
* Extraction Jobs

In this specification it is referred to as **Download Manager**.

This panel reflects the contents of IndexedDB and acts as the user’s workspace for all active and completed extraction jobs.

---

## 5. Primary User Flow

The primary flow has two parallel concerns:

1. Creating a new extraction job via a wizard
2. Monitoring and managing existing jobs via the Download Manager

These operate independently but are visually and behaviourally linked.

---

## 6. New Extraction Wizard

The wizard remains conceptually similar to the existing system and consists of four steps. It occupies the Primary Workspace.

### Step 1: Sites

Purpose: Define point locations for extraction.

UI elements:

* Interactive map showing GBR model boundaries (low-resolution GBR4 boundary)
* Ability to import a CSV file with site name, latitude, longitude
* Manual site addition via map click (prompts for site name)
* Table listing imported sites with status indicators
* Validation warning if sites fall outside GBR4 bounds
* Site removal via table row action or map marker click

Constraints:

* Maximum 2000 sites per extraction job
* Only point based extraction is supported

Validation:

* On CSV import, sites are checked against low-resolution GBR4 boundary
* Sites outside bounds are flagged with warning (not blocked)
* Full grid validation occurs in Step 2 when model is selected

### Step 2: Variables

Purpose: Select model and variables. Validate site locations against selected model grid.

UI elements:

* Model selector (populated from JSON configuration)
* Model description panel showing:

  * Model name and version
  * Description
  * Date range
  * Licence
  * Links to documentation and visualisations
* Site validation warning (if any sites fall outside model domain)
* Variable checklist
* Per variable indicators showing whether depth selection applies

On model selection:

* Grid tiles for selected model are loaded (cached if previously loaded)
* Sites are mapped to grid indices (i, j)
* Warning displayed: "X sites are outside the [Model Name] domain. These will download as NaN."

All information in this step is driven by configuration JSON files bundled with the application.

### Step 3: Depth, Time, and Options

Purpose: Define temporal and vertical scope, interpolation method, and aggregation options.

UI elements:

* Date range picker constrained by model start and end dates
* Time step selection (hourly, daily, monthly)
* Aggregation statistics selection (when daily or monthly selected):
  * Mean (always included)
  * Median, Min, Max, P5, P95 (optional checkboxes)
* Performance warning for large aggregations requiring hourly data download
* Depth checklist (enabled or disabled depending on selected variables)
* Interpolation method selector:
  * Nearest neighbour (default)
  * Bilinear interpolation
* Estimated download time indicator
* Warning messages for long downloads

### Step 4: Review and Submit

Purpose: Confirm job definition and initiate extraction.

UI elements:

* Summary table of selections
* Editable job title field with sensible default
* Informational warning explaining:

  * Downloads run in the browser
  * Storage is temporary
  * Users should download results promptly
* Submit button

On submission:

* A new job is created in IndexedDB
* The job appears immediately in the Download Manager
* The wizard resets to Step 1, ready for a new job

---

## 7. Download Manager Panel

### 7.1 Placement and Visibility

The Download Manager is global and always accessible.

Suggested implementations:

* A collapsible right hand side panel
* Or a persistent bottom drawer
* Or a dedicated “Downloads” button opening a modal panel

The key requirement is that users can monitor downloads while configuring new ones.

### 7.2 Job List View

Each job is represented as a card or row with the following information:

* Job title
* Model name
* Status badge
* Progress bar
* Percentage complete and chunk count
* Start time
* Optional error indicator

Statuses are visually distinct:

* Pending
* Downloading (animated progress bar)
* Completed
* Failed
* Cancelled

### 7.3 Job Actions

Available actions depend on job state.

Downloading:

* Cancel (stops download, preserves completed chunks)

Failed:

* Retry (resumes from last successful chunk)
* View error details
* Remove job (deletes all data)

Completed:

* Download CSV (dropdown with options):
  * Native resolution (hourly/daily)
  * Daily aggregate (if hourly data available)
  * Monthly aggregate (if hourly data available)
* Download metadata (JSON file)
* Remove job (deletes all data)

Cancelled:

* Resume (continues from last successful chunk)
* Remove job (deletes all data)

Retry and Resume preserve completed chunks and continue from where the job stopped.

### 7.4 Progress Feedback

Each active job shows:

* A progress bar updated per completed chunk
* Text such as “Chunk 4 of 29”
* Estimated time remaining (calculated from moving average of last 10 chunks)
* Optional expandable log showing recent events

Time remaining calculation:

* Seconds per chunk = moving average of last N chunks (up to 10)
* Remaining time = seconds per chunk × remaining chunks
* Display format: "~X minutes remaining" or "~X hours remaining"

This mirrors the PoC behaviour but is presented per job rather than globally.

### 7.5 Metadata Access

Completed jobs expose a “View metadata” action that opens a modal or panel displaying:

* Model name and version
* Variable descriptions
* Depth definitions
* Time step aggregation rules
* Licence information
* Data source URLs
* Extraction timestamp

This metadata is also embedded in the CSV header where appropriate.

---

## 8. Concurrency Model in the UI

The UI allows users to submit multiple jobs.

Internally:

* A maximum number of concurrent downloads is enforced (for example 2)
* Excess jobs are queued

UI behaviour:

* Queued jobs display status “Waiting”
* A clear indicator explains that jobs will start automatically
* Users can cancel queued jobs

This avoids overwhelming the THREDDS server while keeping the UI responsive.

---

## 9. Error Handling and Transparency

Errors are first class UI elements.

For failed jobs:

* Status changes to “Failed”
* A clear error summary is shown
* A “View details” action reveals technical information such as HTTP status or parse error excerpts

The UI avoids silent failures. All failures are visible and actionable.

---

## 10. Persistence and Recovery

On page load:

* IndexedDB is scanned for existing jobs
* The Download Manager is populated immediately
* In progress jobs automatically resume unless explicitly cancelled previously

If a job resumes:

* Status briefly shows “Resuming”
* Progress continues from the last completed chunk

This behaviour mirrors the PoC but is now per job.

---

## 11. Configuration Driven UI

All model related UI elements are driven by static JSON configuration files shipped with the application.

Configuration includes:

* Models
* Variables
* Depths
* Time steps
* Size thresholds
* Descriptions
* Links and licences

The UI does not hardcode any model specific logic. Adding or deprecating models requires updating configuration files only.

---

## 12. Non Goals (Initial Version)

The following are explicitly out of scope for the initial UI:

* User accounts or login
* Cross device persistence
* Background downloads using service workers
* Mobile optimised layout
* Advanced accessibility beyond basic keyboard navigation

---

---

## 13. Overall Application Layout

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ eReefs logo        Home  About  Research  Outputs  Contact                    │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  eReefs Data Extraction Tool                                                  │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │                                                                        │ │
│  │  PRIMARY WORKSPACE                                                     │ │
│  │  (Extraction Wizard or other main content)                              │ │
│  │                                                                        │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│                                                                              │
│  ┌───────────────────────────────┐                                          │
│  │ Download Manager ▸             │  (collapsible side panel)               │
│  │                               │                                          │
│  │  [ 2 Active | 1 Waiting ]     │                                          │
│  │                               │                                          │
│  └───────────────────────────────┘                                          │
│                                                                              │
└──────────────────────────────────────────────────────────────────────────────┘
```

The Download Manager can be collapsed to a slim tab and expanded when needed.

---

## 14. Extraction Wizard - Step Indicator

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  1. Sites   →   2. Variables   →   3. Options   →   4. Review & Submit        │
└──────────────────────────────────────────────────────────────────────────────┘
```

Active step is highlighted. Completed steps are clickable.

---

## 15. Step 1 - Sites

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Step 1: Select Sites                                                         │
│                                                                              │
│  ┌──────────────────────────────┐   ┌────────────────────────────────────┐ │
│  │                              │   │ Import sites from CSV               │ │
│  │   MAP VIEW                   │   │                                    │ │
│  │   (GBR boundaries shown)     │   │  [ Drag & drop CSV ]                │ │
│  │                              │   │                                    │ │
│  │   [+] Click to add site      │   │  Required columns:                 │ │
│  │                              │   │   - name                           │ │
│  │   ● Site 1                   │   │   - lat (or latitude)              │ │
│  │   ● Site 2                   │   │   - lon (or longitude)             │ │
│  │   ⚠ Site 3 (outside bounds)  │   │                                    │ │
│  │                              │   │  Maximum: 2000 sites               │ │
│  └──────────────────────────────┘   └────────────────────────────────────┘ │
│                                                                              │
│  ⚠ 1 site is outside the GBR model domain                                   │
│                                                                              │
│  Imported Sites (3 of 2000 max)                                              │
│  ┌───────────┬───────────┬───────────┬──────────┐                           │
│  │ Name      │ Latitude  │ Longitude │ Status   │  [Remove]                 │
│  ├───────────┼───────────┼───────────┼──────────┤                           │
│  │ Site 1    │ -18.15    │ 147.48    │ ✓        │  [x]                      │
│  │ Site 2    │ -19.16    │ 146.89    │ ✓        │  [x]                      │
│  │ Site 3    │ -10.50    │ 160.00    │ ⚠ Outside│  [x]                      │
│  └───────────┴───────────┴───────────┴──────────┘                           │
│                                                                              │
│                                         [ Next Step ]                        │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 16. Step 2 - Variables and Model Selection

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Step 2: Select Model and Variables                                           │
│                                                                              │
│  Data collection                                                             │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │ [ GBR1 Hydro v2 ▼ ]                                                     │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  Model information                                                           │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │ GBR Hydrodynamics near real time model                                  │ │
│  │ Resolution: 1 km                                                        │ │
│  │ Date range: 01 Dec 2014 - 17 Jan 2024                                   │ │
│  │ Licence: CC BY 4.0                                                      │ │
│  │ Links: Model outputs | Skill assessment                                 │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  ⚠ 1 site is outside the GBR1 Hydro v2 domain. It will download as NaN.    │
│                                                                              │
│  Variables                                                                   │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │ [x] Temperature          (depth dependent)     [visualisation]         │ │
│  │ [ ] Salinity             (depth dependent)     [visualisation]         │ │
│  │ [ ] Eastward current     (depth dependent)     [visualisation]         │ │
│  │ [ ] Northward current    (depth dependent)     [visualisation]         │ │
│  │ [ ] Surface elevation    (surface only)                               │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  [ Previous ]                                            [ Next Step ]       │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 17. Step 3 - Depth, Time, and Options

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Step 3: Select Depth, Time, and Options                                      │
│                                                                              │
│  Date range                                                                  │
│  ┌───────────────┐   ┌───────────────┐                                      │
│  │ 01/01/2020    │ - │ 11/01/2020    │                                      │
│  └───────────────┘   └───────────────┘                                      │
│                                                                              │
│  Output temporal resolution                                                  │
│  (●) Hourly (native)                                                         │
│  ( ) Daily (aggregated)                                                      │
│  ( ) Monthly (aggregated)                                                    │
│                                                                              │
│  Aggregation statistics (shown when Daily or Monthly selected)               │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │ [x] Mean (required)  [ ] Median  [ ] Min  [ ] Max  [ ] P5  [ ] P95    │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  Depths                                                                      │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │ [ ] -0.50 m   [ ] -2.35 m   [ ] -5.35 m   [x] -9.00 m                  │ │
│  │ [x] -13.00 m  [ ] -18.00 m  [ ] -24.00 m  [ ] -31.00 m                │ │
│  │ ...                                                                    │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  Interpolation method                                                        │
│  (●) Nearest neighbour - value from closest grid cell                       │
│  ( ) Bilinear - weighted average of surrounding cells                        │
│                                                                              │
│  Estimated download time: ~5 minutes                                         │
│                                                                              │
│  [ Previous ]                                            [ Next Step ]       │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 18. Step 4 - Review and Submit

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Step 4: Review and Submit                                                    │
│                                                                              │
│  Job title                                                                  │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │ GBR1 Temperature Jan 2020                                               │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  Summary                                                                    │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │ Sites:          2                                                      │ │
│  │ Model:          GBR1 Hydro v2                                           │ │
│  │ Variables:      Temperature                                            │ │
│  │ Depths:         -9.00 m, -13.00 m                                       │ │
│  │ Time range:     01 Jan 2020 - 11 Jan 2020                              │ │
│  │ Output:         Daily (mean)                                            │ │
│  │ Interpolation:  Nearest neighbour                                       │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  Estimated download time: ~5 minutes                                        │
│                                                                              │
│  ℹ Downloads run in your browser. Storage is temporary.                     │
│    Please download completed files promptly.                                │
│                                                                              │
│  [ Previous ]                                    [ Submit Request ]          │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 19. Download Manager - Expanded View

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Download Manager                                                             │
│                                                                              │
│ ┌────────────────────────────────────────────────────────────────────────┐ │
│ │ GBR1 Temperature Jan 2020                                                │ │
│ │ Status: Downloading                                                      │ │
│ │ [███████████░░░░░░░░░░░░░░░░░░░░░] 42% (12 / 29 chunks)                  │ │
│ │ Started: 12:03   ~8 minutes remaining                                    │ │
│ │ [ Cancel ]                                                              │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│ ┌────────────────────────────────────────────────────────────────────────┐ │
│ │ GBR1 Salinity Jan 2020                                                   │ │
│ │ Status: Waiting                                                          │ │
│ │ Waiting for available download slot                                      │ │
│ │ [ Cancel ]                                                              │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│ ┌────────────────────────────────────────────────────────────────────────┐ │
│ │ GBR1 Temp Dec 2019                                       🟢 2 days ago   │ │
│ │ Status: Complete                                                         │ │
│ │ [ Download CSV ▼ ]  [ Download metadata ]  [ Remove ]                    │ │
│ │   ├─ Hourly data                                                        │ │
│ │   ├─ Daily aggregate                                                    │ │
│ │   └─ Monthly aggregate                                                   │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│ ┌────────────────────────────────────────────────────────────────────────┐ │
│ │ GBR1 Currents Nov 2019                                   🟠 5 days ago   │ │
│ │ Status: Complete                           ⚠ Download soon              │ │
│ │ [ Download CSV ▼ ]  [ Download metadata ]  [ Remove ]                    │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 20. Failed Job State

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ GBR1 Temperature Jan 2020                                                    │
│ Status: Failed                                                              │
│ Error: HTTP 503 from THREDDS server                                         │
│                                                                              │
│ [ Retry ]   [ View details ]   [ Cancel ]                                   │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 21. Metadata Modal

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Extraction Metadata                                                         │
│                                                                              │
│ Model: GBR1 Hydro v2                                                         │
│ Variable: Temperature                                                       │
│ Depths: -9.00 m, -13.00 m                                                   │
│ Time step: Daily                                                            │
│ Date range: 01 Jan 2020 - 11 Jan 2020                                       │
│                                                                              │
│ Licence: Creative Commons Attribution 4.0                                   │
│ Source: https://thredds.nci.org.au/...                                      │
│                                                                              │
│ [ Close ]                                                                   │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 22. JSON Configuration

### 22.1 Purpose

The JSON configuration defines all model specific knowledge required by the client application to:

* Present available eReefs models and variables in the UI
* Validate user selections (time range, depths, variables)
* Translate user selected latitude, longitude, time, and depth values into OpenDAP indices
* Construct OpenDAP requests consistently without hard coded model logic
* Estimate download size and provide user warnings

The configuration allows models to be added, updated, or deprecated without modifying application code. All configuration files are bundled with and served as part of the static application.

---

### 22.2 Scope and Non Scope

The configuration **does include**:

* Model metadata and descriptions
* OpenDAP endpoints
* Variable definitions and dimensionality
* Depth definitions and mappings
* Time coverage and indexing rules
* Grid definitions for spatial index mapping
* Size and warning thresholds
* UI relevant informational links and licence text

The configuration **does not include**:

* Application logic
* Download scheduling logic
* Chunking strategy
* Retry policies
* UI layout or wording beyond model specific descriptions

---

### 22.3 Configuration Architecture

The configuration is composed of multiple JSON files with clear responsibilities.

Suggested structure:

```
config/
├── models.json
├── grids/
│   ├── gbr1_curvilinear.json
│   ├── gbr4_curvilinear.json
│   └── ...
├── grids/tiles/
│   ├── gbr1/
│   │   ├── tile_0_0.geojson
│   │   ├── tile_0_1.geojson
│   │   └── ...
│   └── gbr4/
│       └── ...
└── schema/
    └── model.schema.json
```

All configuration files are loaded at runtime from the application itself.

---

### 22.4 Models Configuration

`models.json` is the primary entry point consumed by the UI.

Each model entry describes one eReefs model and all information required to extract data from it.

Example structure (illustrative):

```json
{
  "id": "gbr1_hydro_v2",
  "name": "GBR1 Hydro v2",
  "status": "stopped",
  "description": "GBR Hydrodynamics near real time model with 1 km resolution grid.",
  "opendap": {
    "endpoint": "https://thredds.nci.org.au/thredds/dodsC/...",
    "asciiSupported": true
  },
  "time": {
    "startDate": "2014-12-01",
    "endDate": "2024-01-17",
    "timeZone": "Australia/Brisbane",
    "indexing": "continuous",
    "units": "hours since 1990-01-01 00:00:00"
  },
  "depths": {
    "values": [-0.5, -2.35, -5.35, -9.0, -13.0],
    "indexMapping": "exact"
  },
  "grid": {
    "type": "curvilinear",
    "gridId": "gbr1_curvilinear",
    "tileLayout": [8, 8]
  },
  "variables": [...],
  "sizeEstimation": {
    "approxRowSizeBytes": 176,
    "thresholds": {
      "small": 500,
      "medium": 10000
    }
  },
  "links": {
    "modelOutputs": "...",
    "skillAssessment": "..."
  },
  "licence": {
    "name": "Creative Commons Attribution 4.0",
    "url": "http://creativecommons.org/licenses/by/4.0/"
  }
}
```

---

### 22.5 Variable Definitions

Each variable defines how the UI presents it and how the extraction logic constructs requests.

Key requirements:

* Dimensionality must be explicit
* Depth applicability must be explicit
* Variable name must match OpenDAP variable name

Example:

```json
{
  "id": "temp",
  "name": "Temperature",
  "dimensions": ["time", "depth", "lat", "lon"],
  "depthDependent": true,
  "visualisationLink": "https://ereefs.aims.gov.au/...",
  "description": "Sea water temperature"
}
```

Variables without depth slices (for example wind) declare dimensions accordingly:

```json
{
  "id": "wspeed_u",
  "name": "Eastward wind speed",
  "dimensions": ["time", "lat", "lon"],
  "depthDependent": false
}
```

The UI uses this information to:

* Enable or disable depth selection
* Display correct explanatory text
* Prevent invalid combinations

---

### 22.6 Spatial Grid Configuration

Models that require spatial index conversion reference a grid configuration.

Grid configurations describe how latitude and longitude values are mapped to `i` and `j` indices.

Key properties:

* Grid type (curvilinear, rectilinear, unstructured)
* Tile layout
* Bounding boxes per tile
* Source of GeoJSON geometry

Example grid config:

```json
{
  "gridId": "gbr1_curvilinear",
  "type": "curvilinear",
  "tiles": {
    "rows": 8,
    "cols": 8,
    "pathTemplate": "config/grids/tiles/gbr1/tile_{row}_{col}.geojson"
  },
  "bounds": {
    "minLat": -25,
    "maxLat": -9,
    "minLon": 142,
    "maxLon": 155
  }
}
```

---

### 22.7 GeoJSON Tile Strategy

Curvilinear grids are preprocessed offline into tiled GeoJSON files.

* Each tile contains a subset of grid cells with associated `i` and `j` indices
* Each tile has a bounding box
* The client loads only tiles whose bounding boxes intersect the user selected sites

This allows efficient client side spatial lookup without loading full grid geometry.

The configuration provides:

* Tile layout
* Path template
* Grid association per model

The preprocessing script is responsible for generating these tiles from source shapefiles or NetCDF grid definitions.

---

### 22.8 Time Index Mapping

The configuration specifies how time values are mapped to OpenDAP indices.

Properties include:

* Reference time units
* Indexing style (continuous or discrete)
* Allowed time steps (hourly, daily, monthly)
* Informational aggregation descriptions

The application code performs all calculations using this metadata.

---

### 22.9 Depth Index Mapping

Depth definitions include:

* List of supported depth values
* Mapping strategy (exact match or nearest)
* Ordering (surface to bottom or vice versa)

This allows consistent depth to index conversion across models.

---

### 22.10 Size and Warning Configuration

Configuration includes thresholds used by the UI to:

* Estimate file size
* Display warnings for large downloads
* Indicate expected download duration categories

Actual calculations are performed in code using these thresholds.

---

### 22.11 Configuration Generation and Maintenance

Configuration files are generated and maintained using a separate preprocessing pipeline that:

* Reads representative NetCDF datasets
* Extracts variable definitions and dimensions
* Extracts grid geometry
* Generates tiled GeoJSON grids
* Produces initial JSON configuration files

The application treats all configuration as trusted, static input.

---

### 22.12 UI Responsibilities Driven by Configuration

The UI uses configuration to:

* Populate model and variable selectors
* Display model descriptions and links
* Validate user input
* Determine which grid data to load
* Construct OpenDAP requests
* Display metadata alongside completed downloads

No model specific logic is hard coded in the UI.

Sure - here is a **tight, non wordy, design facing bullet list** intended to communicate constraints and strategy clearly to an LLM or developer. This is written as rules and observations rather than narrative.

---

## 23. Request Performance - Key Takeaways

* Request cost is dominated by **time steps**, not spatial extent or variable count.
* Performance correlates more closely with **number of days / backend files accessed** than raw data size.
* Switching to a new time range is the **primary performance bottleneck**.
* Each OpenDAP ASCII request has a **fixed initial response cost of ~10 seconds** before data starts streaming.
* After initial response, data streams slowly at approximately **300 kB per second**.
* Very large spatial requests become **bandwidth bound** due to payload size.
* Increasing spatial extent within a time slice has **minimal impact on initial response time** until payloads become large.
* Spatial requests up to roughly **100 x 100 pixels** add only a few seconds to initial response.
* Locations within approximately **100 pixels** should be **clustered into shared spatial requests**.
* Requesting **multiple variables in a single call does not significantly slow responses**.
* Variables are stored in the same backend files and should be **grouped per request**.
* Backend exhibits **file level caching** behaviour.
* Repeating the same or similar request often **halves initial response time**.
* Cache benefits are largely lost when **switching time periods**.
* Optimal strategy:
  * Chunk primarily by **time**
  * Align chunks to **daily file boundaries**
  * For each time chunk:

    * Request **all variables together**
    * Request **all nearby locations together**
  * Minimise switching between time blocks

---

## 24. CSV Output Format

### 24.1 Long Format Structure

The output CSV uses a long (tidy) format with one observation per row. This format is flexible for analysis tools and clearly separates dimensions from values.

The column structure differs between native resolution and aggregated output to reflect the semantic difference between a time snapshot and a time period.

**Native resolution columns (hourly/daily snapshots):**

| Column | Description |
|--------|-------------|
| `datetime` | ISO 8601 timestamp of the observation (e.g., `2019-01-01T00:00`) |
| `variable` | Variable identifier from model configuration (e.g., `temp`, `salt`) |
| `depth` | Depth value in metres. Empty string for non-depth-dependent variables |
| `site_name` | User-provided site name from imported CSV |
| `latitude` | Site latitude (6 decimal places) |
| `longitude` | Site longitude (6 decimal places) |
| `value` | Extracted value (6 significant figures). See NaN handling below |
| `distance_km` | Distance from site coordinates to nearest grid cell centre (km) |
| `interpolation` | Interpolation method used: `nearest` or `bilinear` |

**Aggregated output columns (daily or monthly aggregation):**

When temporal aggregation is selected, the time representation changes to a period with start and end bounds, and statistics columns replace the single `value` column:

| Column | Description |
|--------|-------------|
| `start_datetime` | ISO 8601 timestamp of aggregation period start (e.g., `2019-01-01T00:00`) |
| `end_datetime` | ISO 8601 timestamp of aggregation period end (e.g., `2019-01-01T23:00` for daily) |
| `variable` | Variable identifier from model configuration |
| `depth` | Depth value in metres. Empty string for non-depth-dependent variables |
| `site_name` | User-provided site name from imported CSV |
| `latitude` | Site latitude (6 decimal places) |
| `longitude` | Site longitude (6 decimal places) |
| `mean` | Arithmetic mean of values in aggregation period (always included) |
| `median` | Median value (optional, user-selected) |
| `min` | Minimum value (optional, user-selected) |
| `max` | Maximum value (optional, user-selected) |
| `p5` | 5th percentile (optional, user-selected) |
| `p95` | 95th percentile (optional, user-selected) |
| `distance_km` | Distance from site coordinates to nearest grid cell centre (km) |
| `interpolation` | Interpolation method used: `nearest` or `bilinear` |

Users select which statistics to include. At minimum, `mean` is always included for aggregated output.

### 24.2 Example Output (Native Temporal Resolution)

Native resolution data represents instantaneous snapshots at each timestamp:

```csv
datetime,variable,depth,site_name,latitude,longitude,value,distance_km,interpolation
2019-01-01T00:00,temp,-2.35,Myrmidon Reef,-18.265599,147.389028,25.4321,0.42,nearest
2019-01-01T01:00,temp,-2.35,Myrmidon Reef,-18.265599,147.389028,25.4187,0.42,nearest
2019-01-01T00:00,wspeed_u,,Myrmidon Reef,-18.265599,147.389028,-9.56849,0.42,nearest
```

### 24.3 Example Output (Daily Aggregation)

Daily aggregation shows the period bounds explicitly:

```csv
start_datetime,end_datetime,variable,depth,site_name,latitude,longitude,mean,min,max,distance_km,interpolation
2019-01-01T00:00,2019-01-01T23:00,temp,-2.35,Myrmidon Reef,-18.265599,147.389028,25.4254,24.8901,26.0123,0.42,nearest
2019-01-02T00:00,2019-01-02T23:00,temp,-2.35,Myrmidon Reef,-18.265599,147.389028,25.5102,25.1234,25.9876,0.42,nearest
```

### 24.4 Example Output (Monthly Aggregation)

Monthly aggregation handles variable month lengths unambiguously:

```csv
start_datetime,end_datetime,variable,depth,site_name,latitude,longitude,mean,distance_km,interpolation
2019-01-01T00:00,2019-01-31T23:00,temp,-2.35,Myrmidon Reef,-18.265599,147.389028,25.6721,0.42,nearest
2019-02-01T00:00,2019-02-28T23:00,temp,-2.35,Myrmidon Reef,-18.265599,147.389028,26.1234,0.42,nearest
```

### 24.5 Numeric Precision

All numeric values are formatted with a maximum of 6 significant figures:

* Latitude/longitude: 6 decimal places
* Depth: 2 decimal places
* Values: 6 significant figures
* Distance: 2 decimal places

### 24.6 NaN Handling

NaN values occur when:

* The grid cell is over land
* The requested depth exceeds the water column depth at that location
* The site falls outside the model domain
* Source data contains missing values

**Representation options considered:**

| Option | Pros | Cons |
|--------|------|------|
| Empty cell | Clean, common convention | Some tools interpret as zero |
| `NaN` string | Explicit, familiar to scientists | Column detected as text in Excel |
| `-9999` | Numeric, common in oceanography | Could be confused with real data |
| `NA` | R convention | Column detected as text |

**Decision:** Use empty cell as the primary representation. This is the most compatible with spreadsheet software and analysis tools. The metadata file documents this convention explicitly.

### 24.7 Depth Representation for Non-Depth Variables

Variables that are not depth-dependent (e.g., wind speed, surface elevation) have an **empty string** in the depth column rather than a sentinel value like `99999.9`.

### 24.8 Minimal Provenance in CSV

The CSV includes a minimal header comment for provenance if the metadata file is lost:

```csv
# eReefs Data Extraction
# Model: gbr1_H4p0_ABARRAr2_OBRAN2020_FG2Gv3_Dhnd
# Extracted: 2026-02-05T10:30:00+10:00
# Full metadata: download separately from extraction tool
datetime,variable,depth,site_name,latitude,longitude,value,distance_km,interpolation
```

The model identifier is the technical ID that uniquely identifies the data source, enabling lookup of full metadata.

---

## 25. Metadata File

### 25.1 Purpose

The metadata file provides complete provenance and context for the extracted data. It is offered as a separate download to minimise CSV file size while ensuring full documentation is available.

### 25.2 Format

JSON format for machine readability:

```json
{
  "extraction": {
    "tool": "eReefs Data Extraction Tool",
    "version": "1.0.0",
    "timestamp": "2026-02-05T10:30:00+10:00",
    "jobTitle": "GBR1 Temperature Jan 2020"
  },
  "model": {
    "id": "gbr1_H4p0_ABARRAr2_OBRAN2020_FG2Gv3_Dhnd",
    "name": "GBR1 Hydro v2",
    "description": "GBR Hydrodynamics near real time model with 1 km resolution grid.",
    "source": "https://thredds.nci.org.au/thredds/dodsC/..."
  },
  "parameters": {
    "sites": [
      {"name": "Myrmidon Reef", "latitude": -18.265599, "longitude": 147.389028}
    ],
    "variables": [
      {"id": "temp", "name": "Temperature", "units": "degrees C"}
    ],
    "depths": [-2.35, -9.0],
    "dateRange": {"start": "2020-01-01", "end": "2020-01-11"},
    "temporalResolution": "hourly",
    "interpolation": "nearest"
  },
  "aggregation": {
    "enabled": false,
    "period": null,
    "statistics": null
  },
  "licence": {
    "name": "Creative Commons Attribution 4.0",
    "url": "http://creativecommons.org/licenses/by/4.0/"
  },
  "conventions": {
    "nanRepresentation": "empty cell",
    "timezone": "Australia/Brisbane",
    "depthConvention": "negative values indicate depth below surface"
  }
}
```

---

## 26. Chunking Strategy

This section defines how large extraction requests are decomposed into smaller, resumable chunks. The strategy is based on the proven approach from the JavaScript PoC.

### 26.1 Chunk Definition

A **chunk** is a single OpenDAP request that retrieves data for:

* One time block (aligned to daily file boundaries)
* All selected variables (grouped together)
* A spatial cluster of nearby sites (within ~100 pixels)
* All selected depths

### 26.2 Chunking Rules

1. **Primary chunking axis: Time**
   * Chunks are aligned to daily file boundaries in the source data
   * Each chunk can contain up to 120 time steps, 5 days for hourly data (Hydro model) or 120 days for daily data (BGC)
   * Chunks should align with day boundaries. 

2. **Spatial clustering**
   * Sites within approximately 100 grid pixels of each other are grouped
   * A bounding box is computed for each cluster
   * Data for the entire bounding box is downloaded, then filtered to requested sites
   * This reduces request count while adding minimal bandwidth overhead

3. **Variable grouping**
   * All selected variables are requested together per chunk
   * Variables share backend files, so grouping has minimal performance cost

4. **Depth handling**
   * All selected depths are included in each chunk request
   * Depth slicing does not significantly impact request time

### 26.3 Chunk Size Targets

* Target chunk download time: 10-30 seconds
* This provides responsive progress feedback while maintaining efficiency
* Chunk size may be adjusted based on observed performance

### 26.4 Chunk Storage

Each completed chunk is immediately stored in IndexedDB:

* Raw hourly data is preserved, although only the pixels around the sites are retained from clustered downloads, not the full cluster data.
* Chunk includes metadata for reconstruction
* Chunks are indexed by job ID and chunk index

### 26.5 Progress Calculation

* Total chunks = (days in range) × (number of spatial clusters)
* Progress percentage = (completed chunks / total chunks) × 100
* UI displays: "Chunk X of Y" with progress bar

---

## 27. Storage Management

### 27.1 Persistence Model

All job data is stored in IndexedDB, which is:

* Browser-scoped (not shared across devices)
* Persistent across sessions (survives browser restart)
* **Not reliable long-term** (browser updates, clearing data, storage pressure can delete it)

### 27.2 Storage Freshness Indicators

Completed jobs display a visual age indicator to encourage timely download:

| Age | Visual Indicator | Message |
|-----|------------------|--------|
| < 3 days | Green badge | — |
| 3-7 days | Orange badge | "Download soon" |
| > 7 days | Red badge | "At risk - download now" |

### 27.3 Estimated Download Time

**Before submission**, the UI displays:

* Estimated download time based on:
  * Number of days in time range
  * Number of spatial clusters
  * Assumed seconds per chunk (configurable, default ~15s)
* Warning thresholds:
  * < 5 minutes: No warning
  * 5-30 minutes: "This may take a while"
  * 30+ minutes: "This will take a long time. Consider breaking into smaller requests."

**During download**, the UI displays:

* Time remaining estimate
* Calculated from moving average of last 10 chunk download times
* Format: "Estimated time remaining: X minutes"

### 27.4 Storage Limits

The UI does not enforce a maximum job size. Instead:

* Users are shown estimated download time to self-regulate
* Natural download speed limits (hours for large requests) prevent excessive storage use
* Typical upper bound: ~1 million rows (~50-100 MB stored)
* If IndexedDB quota is exceeded, a clear error is shown with guidance to remove old jobs

### 27.5 Job Cleanup

Completed jobs remain in storage until explicitly removed by the user. The UI:

* Prominently displays the "Remove" action for completed jobs
* Shows storage age indicators (see 27.2)
* May show total storage used if feasible

---

## 28. Temporal Aggregation

### 28.1 Native Temporal Resolution

The initial implementation always downloads data at the native model temporal resolution:

* **GBR1/GBR4 Hydro**: Hourly
* **BGC models**: Daily

### 28.2 Aggregation Options

Users may select temporal aggregation in Step 3 of the wizard:

* **Hourly** (native, no aggregation for Hydro models)
* **Daily**
* **Monthly**

### 28.3 Aggregation Statistics

When aggregation is enabled, users select which statistics to include:

| Statistic | Default | Description |
|-----------|---------|-------------|
| Mean | Always included | Arithmetic mean |
| Median | Optional | Middle value |
| Min | Optional | Minimum value |
| Max | Optional | Maximum value |
| P5 | Optional | 5th percentile |
| P95 | Optional | 95th percentile |

### 28.4 Aggregation Rules

1. **No partial periods**
   * Aggregation only includes complete periods
   * If date range starts mid-month, that partial month is excluded from monthly aggregation
   * Daily aggregation requires all hours present for that day

2. **NaN handling in aggregation**
   * If more than 5% of input values in an aggregation period are NaN, the output is NaN
   * Otherwise, NaN values are excluded from the calculation
   * This allows minor data gaps without invalidating long-term averages

3. **Aggregation is client-side**
   * Hourly data is downloaded and stored locally
   * Aggregation is computed from stored data when generating output
   * This allows multiple output options from a single download

### 28.5 Multi-Resolution Output

After download completes, users may generate multiple outputs:

* Download hourly CSV
* Download daily aggregate CSV (with selected statistics)
* Download monthly aggregate CSV (with selected statistics)

This is a post-download operation that does not require re-downloading data.


### 28.6 Future Enhancement: Pre-aggregated Data

A future version may support pre-calculated aggregated datasets:

* Daily, monthly, and annual aggregates on a regular grid
* Significantly faster download for users who only need mean values
* Would require logic to switch data sources based on user requirements
* Out of scope for initial implementation

---

## 29. Site Management and Validation

### 29.1 Maximum Sites

The application supports up to **2000 sites** per extraction job. This limit matches the existing tool and prevents excessive request complexity.

### 29.2 Site Import

Sites are imported via CSV with required columns:

* `name` - User-defined site identifier (included in output)
* `lat` or `latitude` - Decimal degrees, negative for southern hemisphere
* `lon` or `longitude` - Decimal degrees

### 29.3 Manual Site Addition

In addition to CSV import, the map interface supports:

* Click to add a point
* Prompt for site name
* Display marker on map
* Add to site table
* Click existing marker to remove

### 29.4 Two-Stage Validation

**Stage 1: On CSV import (Step 1)**

* Application loads a low-resolution GeoJSON boundary for GBR4 (the largest model extent)
* Any sites outside this boundary receive an immediate warning
* Warning text: "X sites are outside the maximum model domain and will not return data"
* Sites are marked visually on the map and in the table
* User may proceed (data will be NaN for those sites)

**Stage 2: On model selection (Step 2)**

* When user selects a specific model, full validation occurs
* Application loads the appropriate grid tiles for the selected model
* Sites are mapped to grid indices (i, j)
* Sites outside the model domain are flagged
* Warning text: "X sites are outside the [Model Name] domain. These will download as NaN."
* Grid mapping results are cached to avoid recalculation if user switches between models

### 29.5 Grid Index Caching

Grid tiles are loaded on demand and cached:

* Only tiles intersecting site bounding boxes are loaded
* Mapping from (lat, lon) to (i, j) is cached per model
* Switching models triggers recalculation only if cache is missing
* Cache is session-scoped (not persisted to IndexedDB)

### 29.6 Duplicate Grid Cells

If multiple sites map to the same grid cell:

* Each site receives identical data values
* Sites are distinguished by `site_name` in output
* No deduplication is performed—user intent is preserved

---

## 30. Spatial Interpolation

### 30.1 Interpolation Options

Users select interpolation method in Step 3 (or Step 4 Review):

| Method | Description |
|--------|-------------|
| **Nearest neighbour** | Value from closest grid cell centre |
| **Bilinear** | Weighted average of surrounding 2×2 grid cells |

### 30.2 Default Behaviour

* Default: **Nearest neighbour**
* Bilinear is optional and clearly explained in UI

### 30.3 Implementation Impact

**Nearest neighbour:**
* Download single grid cell per site cluster
* Minimal data volume

**Bilinear:**
* Download 2×2 grid around each site
* When clustering nearby sites, expand bounding box by 1 pixel in each direction
* Interpolation computed client-side after download
* Negligible impact on download time (1 vs 4 pixels is within noise)

### 30.4 Output Metadata

The output CSV includes:

* `interpolation` column: `nearest` or `bilinear`
* `distance_km` column: distance from site to nearest grid cell centre

This ensures transparency about data provenance.

### 30.5 Post-Download Option (Future)

A future enhancement could allow users to:

* Always download 2×2 grid data
* Choose interpolation method after download
* Generate different outputs with different interpolation

This requires storing additional grid data and is out of scope for initial implementation.

---

## 31. Error Handling and Recovery

### 31.1 Retry Logic

Based on the proven PoC approach:

* **Max retries per chunk**: 3
* **Initial delay**: 1000 ms
* **Backoff multiplier**: 2
* **Max delay**: 8000 ms
* **Retry sequence**: 1s → 2s → 4s → fail

### 31.2 Retryable Errors

| Error Type | Action |
|------------|--------|
| Network error | Retry with backoff |
| HTTP 5xx | Retry with backoff |
| HTTP 429 (rate limit) | Retry with longer backoff |
| Timeout | Retry with backoff |

### 31.3 Non-Retryable Errors

| Error Type | Action |
|------------|--------|
| HTTP 4xx (except 429) | Fail immediately |
| Parse error | Fail immediately |

### 31.4 Chunk-Level Recovery

If a chunk fails after all retries:

* Job status changes to "Failed"
* Error details are stored with the job
* Successfully downloaded chunks are preserved
* User can "Retry" to resume from the failed chunk

### 31.5 Session Recovery

On page load:

1. IndexedDB is scanned for jobs
2. Jobs with status "in-progress" are identified
3. For each in-progress job:
   * Query completed chunks
   * Resume downloading from the next required chunk
4. Status briefly shows "Resuming" before continuing

### 31.6 Timeout Handling

* Individual requests timeout after 60 seconds
* Timeout triggers retry logic
* If a job is stuck in "Resuming" state for more than 30 seconds, show error and allow manual retry

---

## 32. Time Zone Handling

### 32.1 Model Time Zone

Model time zones are specified in configuration:

* GBR models use `Australia/Brisbane` (AEST, UTC+10, no daylight saving)
* This is documented in the model information panel

### 32.2 UI Date Pickers

* Date pickers display dates in the model's time zone
* No time-of-day selection (dates only)
* Start date: 00:00 in model time zone
* End date: 23:59 in model time zone (inclusive)

### 32.3 Output Timestamps

* CSV timestamps are in the model's time zone
* Format: ISO 8601 without offset (e.g., `2020-01-01T00:00`)
* Metadata file documents the time zone explicitly

---


