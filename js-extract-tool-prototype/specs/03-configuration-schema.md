# 03 - Configuration Schema

**Part of:** [eReefs Data Extraction Tool Specification](00-index.md)  
**Status:** Draft  
**Last Updated:** February 6, 2026

---

## Table of Contents

1. [Purpose](#1-purpose)
2. [Scope and Non-Scope](#2-scope-and-non-scope)
3. [Configuration Architecture](#3-configuration-architecture)
4. [Models Configuration](#4-models-configuration)
5. [Variable Definitions](#5-variable-definitions)
6. [Spatial Grid Configuration](#6-spatial-grid-configuration)
7. [Boundary JSON](#7-boundary-geojson)
8. [Time Index Mapping](#8-time-index-mapping)
9. [Depth Index Mapping](#9-depth-index-mapping)
10. [Size and Warning Configuration](#10-size-and-warning-configuration)
11. [Configuration Generation and Maintenance](#11-configuration-generation-and-maintenance)
12. [UI Responsibilities Driven by Configuration](#12-ui-responsibilities-driven-by-configuration)

---

## 1. Purpose

The JSON configuration defines all model-specific knowledge required by the client application to:

* Present available eReefs models and variables in the UI
* Validate user selections (time range, depths, variables)
* Translate user-selected latitude, longitude, time, and depth values into OpenDAP indices
* Construct OpenDAP requests consistently without hard-coded model logic
* Estimate download size and provide user warnings

The configuration allows models to be added, updated, or deprecated without modifying application code. All configuration files are bundled with and served as part of the static application.

---

## 2. Scope and Non-Scope

### 2.1 Configuration DOES Include

* Model metadata and descriptions
* OpenDAP endpoints
* Variable definitions and dimensionality
* Depth definitions and mappings
* Time coverage and indexing rules
* Grid definitions for spatial index mapping
* Size and warning thresholds
* UI-relevant informational links and licence text

### 2.2 Configuration DOES NOT Include

* Application logic
* Download scheduling logic
* Chunking strategy
* Retry policies
* UI layout or wording beyond model-specific descriptions

---

## 3. Configuration Architecture

The configuration is composed of multiple JSON files with clear responsibilities.

### 3.1 Suggested Structure

```
config/
├── models.json                      # Primary entry point
├── grids/
│   ├── gbr1_curvilinear.json       # Grid metadata
│   ├── gbr4_curvilinear.json
│   └── ...
└── schema/
    └── model.schema.json            # JSON schema validation
```

All configuration files are loaded at runtime from the application itself (bundled as static assets).

---

## 4. Models Configuration

### 4.1 Overview

`models.json` is the primary entry point consumed by the UI.

Each model entry describes one eReefs model and all information required to extract data from it.

### 4.2 Model Entry Structure

```json
{
  "models": [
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
        "values": [0.5, 2.35, 5.35, 9.0, 13.0, 18.0, 24.0, 31.0],
        "indexMapping": "exact",
        "dimension": "k",
        "coordVar": "zc"
      },
      "grid": {
        "type": "curvilinear",
        "gridId": "gbr1_curvilinear"
      },
      "opendapDimensions": {
        "order": ["time", "k", "j", "i"],
        "time": {"dimension": "time", "coordVar": "time"},
        "depth": {"dimension": "k", "coordVar": "zc"},
        "y": {"dimension": "j", "coordVar": "latitude"},
        "x": {"dimension": "i", "coordVar": "longitude"}
      },
      "variables": [
        {
          "id": "temp",
          "name": "Temperature",
          "dimensions": ["time", "k", "j", "i"],
          "depthDependent": true,
          "units": "degrees C",
          "visualisationLink": "https://ereefs.aims.gov.au/...",
          "description": "Sea water temperature"
        },
        {
          "id": "salt",
          "name": "Salinity",
          "dimensions": ["time", "k", "j", "i"],
          "depthDependent": true,
          "units": "PSU",
          "visualisationLink": "https://ereefs.aims.gov.au/...",
          "description": "Salinity"
        },
        {
          "id": "eta",
          "name": "Surface elevation",
          "dimensions": ["time", "j", "i"],
          "depthDependent": false,
          "units": "m",
          "visualisationLink": "https://ereefs.aims.gov.au/...",
          "description": "Sea surface elevation relative to mean sea level"
        }
      ],
      "sizeEstimation": {
        "approxRowSizeBytes": 176,
        "thresholds": {
          "small": 500,
          "medium": 10000
        }
      },
      "links": {
        "modelOutputs": "https://ereefs.aims.gov.au/...",
        "skillAssessment": "https://..."
      },
      "licence": {
        "name": "Creative Commons Attribution 4.0",
        "url": "http://creativecommons.org/licenses/by/4.0/"
      }
    }
  ]
}
```

### 4.3 Field Definitions

#### Root Level

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `id` | string | Yes | Unique model identifier (used internally) |
| `name` | string | Yes | Display name shown in UI |
| `status` | string | Yes | `"active"`, `"stopped"`, or `"deprecated"` |
| `description` | string | Yes | Model description shown in Step 2 |
| `opendap` | object | Yes | OpenDAP endpoint configuration |
| `time` | object | Yes | Temporal coverage and indexing |
| `depths` | object | Conditional | Required if any variables are depth-dependent |
| `grid` | object | Yes | Spatial grid configuration |
| `opendapDimensions` | object | Yes | Canonical dimension mapping used for OpenDAP slicing |
| `variables` | array | Yes | List of available variables |
| `sizeEstimation` | object | Yes | Download size estimation parameters |
| `links` | object | Yes | External links for documentation |
| `licence` | object | Yes | Data licence information |

#### OpenDAP Configuration

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `endpoint` | string | Yes | Base OpenDAP URL for this model |
| `asciiSupported` | boolean | Yes | Whether ASCII response format is available |

#### Time Configuration

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `startDate` | string | Yes | First available date (ISO 8601: YYYY-MM-DD) |
| `endDate` | string | Yes | Last available date (ISO 8601: YYYY-MM-DD) |
| `timeZone` | string | Yes | IANA timezone identifier (e.g., "Australia/Brisbane") |
| `indexing` | string | Yes | `"continuous"` or `"discrete"` |
| `units` | string | Yes | CF conventions time units string |

**Indexing types:**
* `continuous` - Time index maps directly to time value
* `discrete` - Time values exist at specific indices (requires lookup)

#### Depths Configuration

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `values` | array | Yes | List of depth values in metres (positive = below surface) |
| `indexMapping` | string | Yes | `"exact"` or `"nearest"` |
| `dimension` | string | Yes | Name of the **index dimension** used when slicing variables (e.g. `"k"`) |
| `coordVar` | string | Yes | Name of the **coordinate variable** providing depth values for the depth dimension (e.g. `"zc"`) |

#### OpenDAP Dimension Mapping

eReefs datasets typically expose:

* **Index dimensions** used for slicing data variables (commonly `time`, `k`, `j`, `i`)
* **Coordinate variables** that provide values for those dimensions (commonly `time`, `zc`, `latitude`, `longitude`)

The extraction request order is standardized as:

* `[time][k][j][i]`

This mapping is captured in `opendapDimensions` so the client can:

* Construct OpenDAP constraints consistently across variables
* Use `zc` values to populate depth selectors while still slicing by `k`
* Avoid hard-coding dataset-specific dimension quirks

#### Grid Configuration

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `type` | string | Yes | `"curvilinear"`, `"rectilinear"`, or `"unstructured"` |
| `gridId` | string | Yes | References grid definition file |
#### Size Estimation

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `approxRowSizeBytes` | number | Yes | Approximate bytes per CSV row |
| `thresholds.small` | number | Yes | Row count threshold for "small" jobs |
| `thresholds.medium` | number | Yes | Row count threshold for "medium" jobs |

---

## 5. Variable Definitions

### 5.1 Purpose

Each variable defines how the UI presents it and how the extraction logic constructs requests.

### 5.2 Variable Structure

```json
{
  "id": "temp",
  "name": "Temperature",
  "dimensions": ["time", "k", "j", "i"],
  "depthDependent": true,
  "units": "degrees C",
  "visualisationLink": "https://ereefs.aims.gov.au/...",
  "description": "Sea water temperature"
}
```

### 5.3 Field Definitions

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `id` | string | Yes | Variable identifier (matches OpenDAP variable name) |
| `name` | string | Yes | Display name for UI |
| `dimensions` | array | Yes | Ordered list of **index dimensions** as they appear in the dataset (e.g. `["time","k","j","i"]`) |
| `depthDependent` | boolean | Yes | Whether depth selection applies |
| `units` | string | Yes | Physical units (for display and metadata) |
| `visualisationLink` | string | No | URL to visualization tool |
| `description` | string | Yes | Variable description |

### 5.4 Dimensionality Examples

**Depth-dependent variable:**
```json
{
  "id": "temp",
  "dimensions": ["time", "k", "j", "i"],
  "depthDependent": true
}
```

**Surface-only variable:**
```json
{
  "id": "wspeed_u",
  "dimensions": ["time", "j", "i"],
  "depthDependent": false
}
```

### 5.5 UI Usage

The UI uses this information to:

* Enable or disable depth selection
* Display correct explanatory text
* Prevent invalid combinations
* Construct OpenDAP dimension slicing

---

## 6. Spatial Grid Configuration

### 6.1 Purpose

Models that require spatial index conversion reference a grid configuration.

Grid configurations describe how latitude and longitude values are mapped to `i` and `j` indices.

### 6.2 Grid Lookup Approach

**Primary approach:** Fetch lat/lon and depth grids directly from THREDDS via OpenDAP.

This avoids shipping large GeoJSON files (150+ MB for GBR1) and ensures grid data is always current.

**Required grid variables:**

| Variable | Description | Purpose |
|----------|-------------|--------|
| `latitude` | Lat coordinate of each cell center | Spatial lookup |
| `longitude` | Lon coordinate of each cell center | Spatial lookup |
| `botz` | Bottom depth (bathymetry) | Wet/dry cell detection, depth validation |

**OpenDAP Request (example for GBR1):**
```
https://thredds.nci.org.au/thredds/dodsC/fx3/model_data/gbr1_2.0.ncml.ascii?latitude[0:1:2388][0:1:509],longitude[0:1:2388][0:1:509],botz[0:1:2388][0:1:509]
```

**Performance:** ~3-4 seconds to download full lat/lon/botz grids for GBR1 (2389 × 510 cells)

**Cell Classification using `botz`:**

| `botz` Value | Cell Type | Description |
|--------------|-----------|-------------|
| Valid depth, positive value (e.g., 20.5) | Wet cell | Model computes values for this cell |
| -99.0 | Dry cell (land/excluded) | Cell is land or outside model domain |
| NaN | Outside grid | Cell is beyond grid boundaries (GBR1 L-shape) |

### 6.3 Grid Configuration File

**Location:** `config/grids/{gridId}.json`

**Example:** `gbr1_curvilinear.json`

```json
{
  "gridId": "gbr1_curvilinear",
  "type": "curvilinear",
  "dimensions": {
    "i": 510,
    "j": 2389
  },
  "dimensionNames": {
    "i": "i",
    "j": "j"
  },
  "latitudeVar": "latitude",
  "longitudeVar": "longitude",
  "bathymetryVar": "botz",
  "landValue": -99.0,
  "bounds": {
    "minLat": -28.7,
    "maxLat": -7.0,
    "minLon": 142.0,
    "maxLon": 156.5
  },
  "extrapolation": {
    "enabled": true,
    "maxDistanceKm": 6,
    "method": "idw",
    "maxContributingCells": 4
  }
}
```

**Why include `dimensions` and `bounds` if grids are downloaded from THREDDS?**

* `dimensions` allows the client to request the full lat/lon/botz grids in a single OpenDAP call **without** first making a separate metadata request to discover array sizes.
* `bounds` is optional and used for quick pre-checks (e.g. “site clearly outside model extent”) and for setting initial map extents before a grid download completes.

### 6.4 Field Definitions

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `gridId` | string | Yes | Unique grid identifier |
| `type` | string | Yes | Grid type (curvilinear, rectilinear, unstructured) |
| `dimensions.i` | number | Yes | Number of grid columns |
| `dimensions.j` | number | Yes | Number of grid rows |
| `dimensionNames.i` | string | Yes | Dataset dimension name for the x-axis (usually `"i"`) |
| `dimensionNames.j` | string | Yes | Dataset dimension name for the y-axis (usually `"j"`) |
| `latitudeVar` | string | Yes | Name of latitude variable in NetCDF |
| `longitudeVar` | string | Yes | Name of longitude variable in NetCDF |
| `bathymetryVar` | string | Yes | Name of bathymetry/depth variable (e.g., `botz`) |
| `landValue` | number | Yes | Sentinel value indicating land/excluded cell (e.g., -99.0) |
| `bounds.minLat` | number | No | Minimum latitude (optional, for fast pre-checks/UI) |
| `bounds.maxLat` | number | No | Maximum latitude (optional, for fast pre-checks/UI) |
| `bounds.minLon` | number | No | Minimum longitude (optional, for fast pre-checks/UI) |
| `bounds.maxLon` | number | No | Maximum longitude (optional, for fast pre-checks/UI) |
| `extrapolation.enabled` | boolean | Yes | Whether extrapolation is allowed for this model |
| `extrapolation.maxDistanceKm` | number | Yes | Maximum extrapolation distance in kilometers (model-specific, accounts for cell width) |
| `extrapolation.method` | string | Yes | Extrapolation method: `idw` (inverse distance weighting) |
| `extrapolation.maxContributingCells` | number | Yes | Max cells to use for IDW |

### 6.5 Grid Types

**Curvilinear:**
* Lat/lon coordinates vary per grid cell
* Requires spatial index for lookup
* Most eReefs models use this

**Rectilinear:**
* Regular spacing in lat/lon
* Simple index calculation
* Not currently used by eReefs

**Unstructured:**
* Irregular mesh
* Future enhancement
* Out of scope initially

---

## 7. Boundary GeoJSON

### 7.1 Purpose

Pre-generated boundary files provide fast initial validation in Step 1 before the full grid is loaded.

### 7.2 Boundary File

**Location:** `assets/data/GBR4_boundary.json`

Simplified GeoJSON polygon representing the outer boundary of the largest model domain (GBR4).

**Usage:**
* Loaded immediately in Step 1 (Sites)
* Used for fast point-in-polygon test
* Sites outside this boundary are flagged with warning
* Full validation occurs in Step 2 when model is selected

---

## 8. Time Index Mapping

### 8.1 Purpose

The configuration specifies how time values are mapped to OpenDAP indices.

### 8.2 Time Configuration Properties

```json
{
  "time": {
    "startDate": "2014-12-01",
    "endDate": "2024-01-17",
    "timeZone": "Australia/Brisbane",
    "indexing": "continuous",
    "units": "hours since 1990-01-01 00:00:00"
  }
}
```

### 8.3 Indexing Strategies

**Continuous Indexing:**
* Time index = (selected_datetime - reference_datetime) / time_step
* Used when time values are regular intervals
* Most eReefs models use this

**Discrete Indexing:**
* Time values must be looked up in dataset
* Used when time values are irregular
* Requires additional metadata file with time values

### 8.4 Application Responsibilities

The application code performs all calculations using this metadata:

* Parse user-selected date range
* Convert to model time zone
* Calculate start and end indices
* Determine number of time steps
* Align to daily file boundaries (for chunking)

See [04-data-processing.md](04-data-processing.md) for time chunking details.

---

## 9. Depth Index Mapping

### 9.1 Purpose

Depth definitions allow consistent depth-to-index conversion across models.

### 9.2 Depth Configuration

```json
{
  "depths": {
    "values": [0.5, 2.35, 5.35, 9.0, 13.0, 18.0, 24.0, 31.0],
    "indexMapping": "exact",
    "dimension": "k",
    "coordVar": "zc"
  }
}
```

### 9.3 Mapping Strategies

**Exact Mapping:**
* User-selected depth must match configuration value exactly
* Depth index = array index of matching value
* Prevents ambiguity

**Nearest Mapping:**
* User-selected depth mapped to nearest available depth
* Allows flexible depth selection
* May introduce unexpected behavior

### 9.4 Ordering Convention

* Depths listed from surface to bottom
* Positive values indicate depth below surface
* Index 0 = shallowest depth

---

## 10. Size and Warning Configuration

### 10.1 Purpose

Configuration includes thresholds used by the UI to:

* Estimate file size
* Display warnings for large downloads
* Indicate expected download duration categories

### 10.2 Size Estimation Parameters

```json
{
  "sizeEstimation": {
    "approxRowSizeBytes": 176,
    "thresholds": {
      "small": 500,
      "medium": 10000
    }
  }
}
```

### 10.3 Row Size Calculation

**Approximate row size** includes:
* All column values
* Delimiters
* Line endings

Typical values:
* Native resolution: ~150-200 bytes/row
* Aggregated data: ~200-250 bytes/row (additional statistics columns)

### 10.4 Size Categories

| Category | Row Count | Typical File Size | Expected Download Time |
|----------|-----------|-------------------|------------------------|
| Small | < 500 | < 100 KB | < 5 minutes |
| Medium | 500 - 10,000 | 100 KB - 2 MB | 5-30 minutes |
| Large | > 10,000 | > 2 MB | 30+ minutes |

### 10.5 UI Usage

The UI calculates:

```
total_rows = sites × variables × depths × time_steps
estimated_size_mb = (total_rows × approxRowSizeBytes) / 1024 / 1024
estimated_time_minutes = total_chunks × seconds_per_chunk / 60
```

Warnings shown based on thresholds.

---

## 11. Configuration Generation and Maintenance

### 11.1 Offline Preprocessing Pipeline

Configuration files are generated and maintained using a separate preprocessing pipeline that:

1. Reads representative NetCDF datasets
2. Extracts variable definitions and dimensions
5. Produces initial JSON configuration files

### 11.2 Preprocessing Tools

**Required capabilities:**
* Read NetCDF files (Python: xarray, netCDF4)
* Process geospatial data (GDAL, shapely, geopandas)
* Validate JSON schemas

**Example workflow:**

```bash
# Extract model metadata
python scripts/extract_model_config.py \
  --input /path/to/model.nc \
  --output config/models.json
```

### 11.3 Version Control

* Configuration files tracked in git
* Changes reviewed before deployment
* Backward compatibility maintained where possible

### 11.4 Validation

* JSON schema validation before deployment
* Integration tests verify configuration loads correctly

---

## 12. UI Responsibilities Driven by Configuration

### 12.1 Model Selection UI

The UI uses configuration to:

* Populate model dropdown (from `models.json`)
* Display model information panel (description, links, licence)
* Filter models by status (`"active"` only by default)

### 12.2 Variable Selection UI

* Display variable checkboxes (from `model.variables`)
* Show depth dependency indicator
* Provide links to visualizations
* Enable/disable depth selection based on `depthDependent`

### 12.3 Depth Selection UI

* Populate depth checkboxes (from `model.depths.values`)
* Format depth values consistently
* Disable if no depth-dependent variables selected

### 12.4 Date Range Validation

* Constrain date pickers to `model.time.startDate` and `endDate`
* Display date range in model information panel
* Validate user input against model coverage

### 12.5 Load bounding polygon

* Load grid configuration (from `model.grid.gridId`)
* Load relevant GBR4 bounding GeoJSON
* Display validation warnings for sites outside domain

### 12.6 OpenDAP Request Construction

* Build endpoint URL (from `model.opendap.endpoint`)
* Construct dimension slices (from grid indices, time indices, depth indices)
* Select variables (from `model.variables[].id`)
* Set response format (ASCII if `model.opendap.asciiSupported`)

### 12.7 Metadata Generation

* Include model information in metadata file
* Include variable descriptions and units
* Include licence information
* Include data source URL

### 12.8 No Hard-Coded Logic

**Critical principle:** No model-specific logic is hard-coded in the UI or application code.

All model knowledge comes from configuration files.

---

## Related Documents

* **[01-architecture-overview.md](01-architecture-overview.md)** - System architecture
* **[02-ui-ux-specification.md](02-ui-ux-specification.md)** - How configuration drives UI
* **[04-data-processing.md](04-data-processing.md)** - How configuration drives data extraction
* **[06-output-specification.md](06-output-specification.md)** - Metadata file structure

---

**Next:** See [04-data-processing.md](04-data-processing.md) for data extraction details.
