# 02 - UI/UX Specification

**Part of:** [eReefs Data Extraction Tool Specification](00-index.md)  
**Status:** Draft  
**Last Updated:** February 5, 2026

---

## Table of Contents

1. [Landing Page](#1-landing-page)
2. [Extraction Wizard Overview](#2-extraction-wizard-overview)
3. [Step 1: Sites](#3-step-1-sites)
4. [Step 2: Variables](#4-step-2-variables)
5. [Step 3: Depth, Time, and Options](#5-step-3-depth-time-and-options)
6. [Step 4: Review and Submit](#6-step-4-review-and-submit)
7. [Download Manager Panel](#7-download-manager-panel)
8. [Concurrency Model in UI](#8-concurrency-model-in-ui)
9. [Wireframes and Layouts](#9-wireframes-and-layouts)

---

## 1. Landing Page

### 1.1 Purpose

The landing page introduces users to the data extraction tool, explains the eReefs models, and provides a clear entry point to start a new extraction.

### 1.2 Layout

**Hero Banner Section:**

Full-width hero banner with video background (positioned above side navigation):

* **Background video:** `ereefs-hero-keppels-480p-2mbps.mp4`
  * Looped, autoplay, muted, playsinline
  * Full width, covers entire hero section
  * Aspect ratio maintained via object-fit: cover
* **Black overlay:** `rgba(0, 0, 0, 0.4)` to improve text visibility
* **Height:** Responsive
  * 500px default
  * 400px at <1000px width
  * 350px at <800px width  
  * 300px at <768px width
* **Overlaid content (centered):**
  * **Primary heading:** "eReefs Data Extraction Tool"
    * Color: White
    * Font weight: 700 (bold)
    * Font size: 3em (scales down on mobile)
  * **Subtitle:** "Download environmental conditions at your research sites on the Great Barrier Reef"
    * Color: White
    * Font size: 1.25rem (scales down on mobile)
  * **Call to action button:** "Get started"
    * Primary button style
    * Links to `#wizard` (opens extraction wizard)
    * Large size (`btn-lg`)

**Main Content:**
Use text and visuals side-by-side, alternate the text and visual between sections.

#### Time Series Extraction

Introductory paragraph:

> This tool allows you to extract time series data for the environmental variables and locations of interest from the eReefs models.

**Visual:** [extraction-overview.svg]

#### eReefs Models

Explanatory content:

> This tool provides access to the eReefs environmental models. These models capture the 3D dynamics of the waters of the Great Barrier Reef (GBR). This suite is broken into modelling the movement of the water (hydrodynamics), and constituents of the water (biogeochemicals). These models provide an estimate of common environmental variables (temperature, salinity, current, light, turbidity, nutrients) at all locations on the GBR over a 9 year time span.

**Visual:** Example visualisation of the eReefs 4 km hydrodynamic model [eReefs-overview-800px-800kbps.mp4]

#### Available Model Data

Table of available models:

**Hydrodynamic:**
* 1km: December 2014 - 2024, hourly
* 4km: September 2010 - 2022, hourly

**Biogeochemical:**
* 4km: Jan 2015 - 2019, daily

**Visual:** Grid comparison map [grid-comparison-map-2x.png]

**Call to Action:**

Large button: **"Start New Extraction"** → Opens extraction wizard

### 1.3 Navigation

Landing page includes:
* Link back to main eReefs website
* Access to Download Manager
* Footer with collaborator logos

See [07-visual-assets.md](07-visual-assets.md) for footer specification.

---

## 2. Extraction Wizard Overview

The wizard remains conceptually similar to the existing system and consists of four steps. It occupies the Primary Workspace.

### 2.1 Step Indicator

Persistent horizontal step indicator shown at top of wizard:

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  1. Sites   →   2. Variables   →   3. Options   →   4. Review & Submit        │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Visual States:**
* **Active step:** Dark blue circle with white number, bold label
* **Completed steps:** Light blue circle with white number, normal label
* **Future steps:** Grey circle with grey number, grey label

**Important:** All steps always show their numbers (1, 2, 3, 4). Do not replace numbers with checkmarks on completed steps.

**Behavior:**
* Active step is highlighted
* Completed steps show their number with completed styling
* Future steps are disabled until prerequisites met

### 2.2 Navigation Controls

Each step includes:
* **[Previous]** button - Return to previous step (except Step 1)
* **[Next Step]** or **[Submit Request]** button - Advance or submit

Validation occurs on advancement. Invalid selections prevent progression with clear error messages.

---

## 3. Step 1: Sites

### 3.1 Purpose

Define point locations for extraction.

### 3.2 Layout

**Left Panel: Interactive Map**

* Shows GBR model boundaries (low-resolution GBR4 boundary from GBR4_boundary.json)
* Zoom and pan controls
* Click to add site (prompts for site name)
* Site markers displayed as blue circle markers (consistent styling, canvas-rendered for performance)
* Click marker to view popup with site name and coordinates
* Warning indicator for sites outside GBR4 bounds

**Right Panel: CSV Import**

* Drag & drop zone for CSV files
* File picker button as alternative
* **Behavior:** Importing a CSV **replaces all existing sites** with sites from the file
* Instructions:
  ```
  Required columns:
  - name
  - lat (or latitude)
  - lon (or longitude)
  
  Maximum: 10,000 sites
  ```

**Bottom Section: Site Table**

* Columns: Name, Latitude, Longitude, Status, Actions
* **Pagination:** Display 100 sites per page with navigation controls
  * "Showing X-Y of Z sites" info text above table
  * Previous/Next buttons below table
  * Page number buttons for direct navigation
  * Row index displayed before each site name (e.g., "1. Site Name")
* Status indicators:
  * ✓ Valid (green)
  * ⚠ Outside bounds (orange)
* Remove button per row (×)
* Row count: "X of 10,000 max"

### 3.3 Validation

**On CSV Import:**
* Sites checked against GBR4_boundary.json (if loaded)
* Sites outside boundary flagged with warning in table
* Warning text: "X sites are outside the maximum model domain and may not return data"
* User may proceed (validation refined in Step 2)
* **Success feedback:** Sites appear on map and in table (no alert/modal shown for successful import)
* **Error feedback:** Alert shown only for parse errors or validation warnings
* **UX Note:** Silent success - visual feedback via map markers and table rows is sufficient
* **Performance:** For large imports (>200 sites), validation runs asynchronously with "Validating sites..." indicator

**Constraints:**
* Maximum 10,000 sites per extraction job
* Duplicate site names allowed (distinguished by coordinates)
* Invalid CSV format shows error with guidance

### 3.3.1 Implementation Notes

**Map Markers:**
* Use Leaflet CircleMarkers for all sites (not image-based markers)
* CircleMarkers are canvas-rendered, providing consistent performance regardless of site count
* Style: radius 6px, fill color #003d5c (eReefs primary), white border
* All markers added to a FeatureGroup for efficient bulk operations

**Table Pagination:**
* Required to maintain responsive UI with large datasets
* Page size: 100 sites
* Pagination controls appear automatically when site count exceeds page size
* Current page state resets to first page on CSV import
* When removing sites, current page adjusts if it would become empty

### 3.4 Site Classification (Refined in Step 2)

Sites are classified after model selection when the full grid is available:

| Classification | Symbol | Description |
|---------------|--------|-------------|
| **Inside** | ✓ (green) | Point inside valid model cell |
| **Extrapolated** | ⚠ (orange) | Point in land/excluded cell but within 5km of valid data |
| **Outside** | ✗ (red) | Point too far from any valid data |

### 3.4 Manual Site Addition

1. User clicks map location
2. Modal prompts: "Enter site name"
3. Site added to table and shown on map
4. Click existing marker to remove

### 3.5 Wireframe

See [§9.2 Step 1 Wireframe](#92-step-1-sites) for detailed layout.

---

## 4. Step 2: Variables

### 4.1 Purpose

Select model and variables. Validate site locations against selected model grid.

### 4.2 Layout

**Model Selector:**
* Dropdown populated from [03-configuration-schema.md](03-configuration-schema.md)
* Shows model name (e.g., "GBR1 Hydro v2")

**Model Information Panel:**
* Model name and version
* Description
* Resolution
* Date range
* Licence (with link)
* Links to:
  * Model outputs (visualizations)
  * Skill assessment

**Site Validation Panel:**

Shown after grid lookup completes:

```
┌─ Site Validation ─────────────────────────────────────────────┐
│ ✓ 47 sites within model domain                               │
│ ⚠ 3 sites require extrapolation (~1 pixel from wet cell)     │
│ ✗ 1 site outside model domain (too far from wet cells)       │
│                                                                │
│ ┌─ Extrapolation Warning ───────────────────────────────────┐ │
│ │ The following sites fall on land or excluded model cells  │ │
│ │ (botz = -99.0). Values will be estimated from nearby      │ │
│ │ wet cells using inverse distance weighting:               │ │
│ │                                                           │ │
│ │  • Lizard Island North (~0.8 pixels from wet cell)       │ │
│ │  • Green Island Reef (~0.3 pixels from wet cell)         │ │
│ │  • Low Isles (~1.0 pixels from wet cell)                 │ │
│ │                                                           │ │
│ │ ☑ Allow extrapolation for these sites                    │ │
│ │   (uses IDW from nearest wet cells, max ~1 pixel)        │ │
│ └───────────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────┘
```

**Extrapolation Checkbox:**
* Default: Checked (extrapolation allowed)
* If unchecked: Extrapolated sites will return NaN
* Maximum extrapolation distance: ~1 pixel (configurable)

**Variable Checklist:**

Each variable shows:
* Checkbox for selection
* Variable name
* Depth dependency indicator: "(depth dependent)" or "(surface only)"
* Link to visualization (if available)

Example:
```
[×] Temperature          (depth dependent)     [visualisation]
[ ] Salinity             (depth dependent)     [visualisation]
[ ] Eastward current     (depth dependent)     [visualisation]
[ ] Northward current    (depth dependent)     [visualisation]
[ ] Surface elevation    (surface only)
```

### 4.3 Behavior

**On Model Selection:**

1. Latitude/longitude/botz grids fetched from THREDDS (~3-4 seconds)
2. Spatial index (KD-tree) built on **wet cell centers only** (botz ≠ -99.0)
3. Sites are classified (inside wet cell, on land requiring extrapolation, or outside)
4. Sites requiring extrapolation are stored in state (`wizard.extrapolateSites`) for Step 3
5. Validation panel displayed with site status
6. Variable list updated for selected model

**Grid Loading:**
* Lat/lon grids loaded via OpenDAP from THREDDS
* Grids cached in session memory (not persisted)
* Progress indicator: "Loading model grid..." during fetch
* See [04-data-processing.md](04-data-processing.md) for grid lookup algorithm

### 4.4 Validation

* At least one variable must be selected
* Depth-dependent variables require depth selection (validated in Step 3)

### 4.5 Wireframe

See [§9.3 Step 2 Wireframe](#93-step-2-variables-and-model-selection) for detailed layout.

---

## 5. Step 3: Depth, Time, and Options

### 5.1 Purpose

Define temporal and vertical scope, interpolation method, and aggregation options.

### 5.2 Layout

**Date Range Picker:**

* Start date and end date inputs
* Constrained by model date range (from configuration)
* Date validation on input

**Output Temporal Resolution:**

Radio buttons:
* (●) Hourly (native) - Default for Hydro models
* ( ) Daily (aggregated)
* ( ) Monthly (aggregated)

**Aggregation Statistics:**

Shown when Daily or Monthly selected:

Checkboxes:
* [×] Mean (always included, disabled)
* [ ] Median
* [ ] Min
* [ ] Max
* [ ] P5 (5th percentile)
* [ ] P95 (95th percentile)

**Performance Warning:**

Shown for Daily or Monthly aggregation:

ℹ **Note:** Daily and monthly aggregates require downloading hourly data first. This will take longer but allows multiple output options after download.

**Depth Checklist:**

* Shown only if depth-dependent variables selected
* Checkboxes for each available depth (from model configuration)
* Depths shown as negative values (e.g., -0.50 m, -2.35 m)

Example:
```
[ ] -0.50 m   [ ] -2.35 m   [ ] -5.35 m   [×] -9.00 m
[×] -13.00 m  [ ] -18.00 m  [ ] -24.00 m  [ ] -31.00 m
...
```

**Depth Validation Warning:**

Shown when selected depths exceed seafloor depth (`botz`) at some sites:

```
┌─ Depth Warning ──────────────────────────────────────────────┐
│ ⚠ Some depths exceed the seafloor at certain sites:         │
│                                                              │
│  Site              Seafloor (botz)   Depths exceeding       │
│  ────────────────  ───────────────   ──────────────────     │
│  Lizard Island     -15.5 m           -18.0 m, -24.0 m       │
│  Green Island      -8.2 m            -9.0 m, -13.0 m        │
│                                                              │
│ Values at depths below the seafloor will return NaN.        │
│ Consider selecting shallower depths for these sites.        │
└──────────────────────────────────────────────────────────────┘
```

This warning is informational only - users may proceed with the extraction, and depths below the seafloor will simply return NaN values.

**Interpolation Method:**

Radio buttons:
* (●) Nearest neighbour - Value from closest grid cell
* ( ) Bilinear - Weighted average of surrounding cells

**Extrapolation for Nearshore Sites:**

Contextual checkbox based on site validation from Step 2:

*When no sites need extrapolation:*
* ☐ Enable extrapolation for nearshore sites (disabled, greyed out)
  - "No sites require extrapolation"

*When sites need extrapolation:*
* ☑ Enable extrapolation for nearshore sites (enabled, checked by default)
  - "3 sites on land near water: Cairns (0.82 km), Port Douglas (1.15 km), Townsville (0.54 km)"
  - Shows up to 4 site names with distances, then "and X more" if applicable
  - "Uses inverse distance weighting to estimate values from nearby wet cells"

**Estimated Download Time:**

Calculated based on:
* Number of time steps
* Number of spatial clusters
* Assumed seconds per chunk

Display: "Estimated download time: ~X minutes"

**Warning Thresholds:**

| Time | Warning |
|------|---------|
| < 5 min | No warning |
| 5-30 min | ℹ This may take a while. Please keep your browser tab open. |
| 30+ min | ⚠ This will take a long time. Consider breaking into smaller date ranges. |

### 5.3 Validation

* At least one depth must be selected (if depth-dependent variables chosen)
* Date range must be within model coverage
* End date must be after start date

### 5.4 Wireframe

See [§9.4 Step 3 Wireframe](#94-step-3-depth-time-and-options) for detailed layout.

---

## 6. Step 4: Review and Submit

### 6.1 Purpose

Confirm job definition and initiate extraction.

### 6.2 Layout

**Job Title Field:**

* Editable text input
* Default generated from selections: "[Model] [Variables] [Date Range]"
* Example: "GBR1 Temperature Jan 2020"

**Summary Table:**

Read-only display of all selections:

| Parameter | Value |
|-----------|-------|
| Sites | X sites |
| Model | [Model Name] |
| Variables | [Variable list] |
| Depths | [Depth list] or "N/A" |
| Time range | [Start] - [End] |
| Output | [Temporal resolution] [(statistics)] |
| Interpolation | [Method] |

**Estimated Download Time:**

"Estimated download time: ~X minutes"

**Important Notice:**

ℹ **Important:**
* Downloads run in your browser. Storage is temporary.
* Please download completed files promptly.
* Keep this browser tab open during download.

**Action Buttons:**

* **[Previous]** - Return to Step 3
* **[Submit Request]** - Create and start job

### 6.3 Behavior

**On Submit:**

1. Job created in IndexedDB with status "Pending"
2. Job appears immediately in Download Manager
3. Wizard resets to Step 1
4. Success message shown: "Extraction job started"
5. User can start another job or monitor via Download Manager

### 6.4 Wireframe

See [§9.5 Step 4 Wireframe](#95-step-4-review-and-submit) for detailed layout.

---

## 7. Downloads Page

### 7.1 Overview

The Downloads Page is a dedicated page showing all extraction jobs. It is accessible via side navigation and provides visibility into active downloads, completed jobs, and failed requests.

See [01-architecture-overview.md](01-architecture-overview.md) for conceptual overview.

### 7.2 Navigation

**Side Navigation:**
* Persistent side navigation includes: Home, New Extraction, Downloads
* "Downloads" link shows badge with count of active/pending jobs (e.g., "Downloads (1)")
* Clicking "Downloads" navigates to the downloads page

**Page Structure:**
* Full-width page layout
* Header with page title and status summary
* Scrollable list of job cards

### 7.3 Job Card Layout

Each job displays as a card or list item:

**Header:**
* Job title (user-provided)
* Model name (smaller text)

**Status Badge:**
* Color-coded indicator: Pending, Downloading, Completed, Failed, Cancelled, Pending

**Progress Bar:** (for active downloads)
* Visual progress indicator
* Percentage complete: "42%"
* Chunk count: "(12 / 29 chunks)"

**Timestamps:**
* Started time (for active/completed jobs)
* Age indicator (for completed jobs)

**Time Estimates:**
* "~X minutes remaining" (for active downloads)
* Calculated from moving average of last 10 chunks

**Actions:** (state-dependent, see below)

### 7.4 Job Actions by State

#### Downloading

* **[Cancel]** - Stop download, preserve completed chunks

#### Pending (Queued)

* **[Cancel]** - Remove from queue
* Info text: "Download pending - Waiting for available download slot"

#### Completed

* **[Download CSV ▼]** - Dropdown with options:
  * Hourly data (always available for completed jobs)
  * Daily aggregate (available after aggregation computed)
  * Monthly aggregate (available after aggregation computed)
* **[Generate ▼]** - Dropdown to trigger aggregation:
  * Generate Daily (shown if not yet computed)
  * Generate Monthly (shown if not yet computed)
* **[Download metadata]** - JSON file
* **[Remove]** - Delete job and all data

**Aggregation Progress:**

When aggregation is computing, show progress bar:
```
┌────────────────────────────────────────────────────────────────────────┐
│ GBR1 Temp Dec 2019                                                      │
│ Status: Generating daily aggregation...                                │
│ [███████████░░░░░░░░░░░░░░░░░░░░░] 42%                                  │
└────────────────────────────────────────────────────────────────────────┘
```

#### Failed

* **[Retry]** - Resume from last successful chunk
* **[View details]** - Show error information
* **[Remove]** - Delete job and all data

#### Cancelled

* **[Resume]** - Continue from last successful chunk
* **[Remove]** - Delete job and all data

### 7.5 Storage Age Indicators

Completed jobs show age-based warnings:

| Age | Badge | Message |
|-----|-------|---------|
| < 3 days | 🟢 Green | (none) |
| 3-7 days | 🟠 Orange | "Download soon" |
| > 7 days | 🔴 Red | "⚠ At risk - download now" |

### 7.6 Concurrency Status

At top of Download Manager:

**Status Bar:**
* "X Active | Y Pending"
* Example: "[2 Active | 1 Pending]"

**Info Icon:**
* Tooltip: "Maximum 2 concurrent downloads to ensure server stability"

### 7.7 Empty State

When no jobs exist:

```
No extraction jobs yet.

Start a new extraction to begin downloading data.

[Start New Extraction]
```

### 7.8 Wireframe

See [§9.6 Download Manager Wireframe](#96-download-manager-expanded-view) for detailed layout.

---

## 8. Concurrency Model in UI

### 8.1 Purpose

The UI allows users to submit multiple jobs but processes them one at a time to simplify implementation and avoid overwhelming the THREDDS server.

### 8.2 Concurrency Rules

* **Maximum concurrent downloads:** 1
* **Excess jobs:** Automatically queued
* **Queue processing:** First-in, first-out
* **User control:** Can cancel queued jobs

### 8.3 UI Behavior

**When job submitted:**

1. If no active download:
   * Job starts immediately
   * Status: "Downloading"

2. If 1 active download:
   * Job enters queue
   * Status: "Pending"
   * Message: "Download pending - Waiting for current download to complete"

**When active job completes:**

1. Next queued job automatically starts
2. Status changes: "Pending" → "Downloading"
3. Brief notification: "Job started: [Job Title]"

**Visual Indicators:**

* Downloads page header shows: "[X Active | Y Pending]"
* Queued jobs display wait message
* No progress bar shown for queued jobs

### 8.4 User Actions on Queued Jobs

* **Cancel:** Remove from queue, delete job
* **View details:** Show job summary (read-only)

---

## 9. Wireframes and Layouts

### 9.1 Overall Application Layout

**General Layout** (Wizard and Downloads Pages):

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ [eReefs logo]  eReefs Data Extraction Tool   Home About Research Outputs Cont│
├──────────────┬───────────────────────────────────────────────────────────────┤
│              │                                                               │
│  SIDE NAV    │  PRIMARY WORKSPACE                                            │
│              │  (Extraction Wizard or Downloads Page)                         │
│  ┌────────┐  │                                                               │
│  │ Home     │  │                                                               │
│  │ Extract  │  │                                                               │
│  │   Data   │  │                                                               │
│  │ Downloads│  │                                                               │
│  │   (1)    │  │                                                               │
│  └────────┘  │                                                               │
│              │                                                               │
│              │                                                               │
└──────────────┴───────────────────────────────────────────────────────────────┘
```

**Landing Page Layout** (Full-width hero and footer):

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ [eReefs logo]  eReefs Data Extraction Tool   Home About Research Outputs Cont│
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  HERO SECTION (Full Width)                                                   │
│  [Video background with overlay]                                             │
│  "eReefs Data Extraction Tool"                                                │
│  [Get started button]                                                        │
│                                                                              │
├──────────────┬───────────────────────────────────────────────────────────────┤
│              │                                                               │
│  SIDE NAV    │  LANDING PAGE CONTENT                                         │
│              │  (Time Series Extraction, eReefs Models, etc.)                │
│  ┌────────┐  │                                                               │
│  │ Home     │  │                                                               │
│  │ Extract  │  │                                                               │
│  │   Data   │  │                                                               │
│  │ Downloads│  │                                                               │
│  └────────┘  │                                                               │
│              │                                                               │
└──────────────┴───────────────────────────────────────────────────────────────┘
│                                                                              │
│  FOOTER (Full Width - eReefs blue background)                                │
│  eReefs Collaborators                                                        │
│  [Logos] [Description] [Links]                                                │
│                                                                              │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Side Navigation:**
* Persistent left sidebar
* Links: Home, Extract Data, Downloads
* Downloads link shows badge with active job count
* Collapses to hamburger menu at 880px width

**Top Navigation:**
* Background: eReefs dark blue (rgb(15, 82, 140))
* Links to main eReefs website sections
* Hamburger menu at <880px width

**Landing Page Specifics:**
* Hero section renders ABOVE side navigation (full-width)
* Footer renders BELOW side navigation (full-width)
* Hero height: 500px default, scales down on smaller screens (400px at 1000px, 350px at 800px, 300px at 768px)
* Content sections use side-by-side layout with alternating text/image positions (65% media width)

### 9.2 Step 1: Sites

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Step 1: Select Sites                                                         │
│                                                                              │
│  ┌──────────────────────────────────┐   ┌────────────────────────────────┐  │
│  │                                  │   │ Import sites from CSV           │  │
│  │   MAP VIEW                       │   │                                 │  │
│  │   (GBR boundaries shown)         │   │  [ Drag & drop CSV ]            │  │
│  │                                  │   │                                 │  │
│  │   [+] Click to add site          │   │  Required columns:              │  │
│  │                                  │   │   - name                        │  │
│  │   ● Site 1  (blue circle)        │   │   - lat (or latitude)           │  │
│  │   ● Site 2                       │   │   - lon (or longitude)          │  │
│  │   ● Site 3                       │   │                                 │  │
│  │                                  │   │  Maximum: 10,000 sites          │  │
│  └──────────────────────────────────┘   └────────────────────────────────┘  │
│                                                                              │
│  ⚠ 1 site is outside the GBR model domain                                   │
│                                                                              │
│  Imported Sites (523)                                                        │
│  Showing 1-100 of 523 sites                                                  │
│  ┌───────────┬───────────┬───────────┬──────────┐                           │
│  │ Name      │ Latitude  │ Longitude │ Status   │  [Remove]                 │
│  ├───────────┼───────────┼───────────┼──────────┤                           │
│  │ 1. Site A │ -18.15    │ 147.48    │ ✓        │  [x]                      │
│  │ 2. Site B │ -19.16    │ 146.89    │ ✓        │  [x]                      │
│  │ ...       │ ...       │ ...       │ ...      │  ...                      │
│  │ 100. ...  │ -17.80    │ 146.50    │ ✓        │  [x]                      │
│  └───────────┴───────────┴───────────┴──────────┘                           │
│  [ ← Previous ]  1  2  3  ...  6  [ Next → ]                                 │
│                                                                              │
│                                         [ Next Step ]                        │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 9.3 Step 2: Variables and Model Selection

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

### 9.4 Step 3: Depth, Time, and Options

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

### 9.5 Step 4: Review and Submit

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

### 9.6 Downloads Page: Full View

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Downloads                                                   [1 Active | 0 Pending] │
├──────────────────────────────────────────────────────────────────────────────┤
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
│ │ Status: Pending                                                          │ │
│ │ Download pending - Waiting for available download                        │ │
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

### 9.7 Failed Job State

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ GBR1 Temperature Jan 2020                                                    │
│ Status: Failed                                                              │
│ Error: HTTP 503 from THREDDS server                                         │
│                                                                              │
│ [ Retry ]   [ View details ]   [ Remove ]                                   │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 9.8 Metadata Modal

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

## Related Documents

* **[01-architecture-overview.md](01-architecture-overview.md)** - System architecture and principles
* **[03-configuration-schema.md](03-configuration-schema.md)** - Model and variable configuration
* **[04-data-processing.md](04-data-processing.md)** - Grid validation and chunking
* **[05-storage-recovery.md](05-storage-recovery.md)** - Job state management
* **[07-visual-assets.md](07-visual-assets.md)** - Assets and branding

---

**Next:** See [03-configuration-schema.md](03-configuration-schema.md) for model configuration details.
