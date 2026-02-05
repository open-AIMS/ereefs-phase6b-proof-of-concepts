# 08 - Preprocessing Tools

**Part of:** [eReefs Data Extraction Tool Specification](00-index.md)  
**Status:** Draft  
**Last Updated:** February 5, 2026

---

## Table of Contents

1. [Overview](#1-overview)
2. [Boundary File Generation](#2-boundary-file-generation)
3. [Model Metadata Extraction](#3-model-metadata-extraction)
4. [Configuration File Generation](#4-configuration-file-generation)
5. [File Size Optimization Strategies](#5-file-size-optimization-strategies)
6. [Deployment Considerations](#6-deployment-considerations)

---

## 1. Overview

### 1.1 Purpose

The preprocessing tools are responsible for generating all configuration files and grid data required by the client application. These tools run **offline** (not in the browser) and their outputs are committed to the repository.

### 1.2 Scope

**Tools generate:**
* Model configuration JSON files
* Grid metadata files (dimensions, variable names, bounds)
* Boundary GeoJSON files (for initial site validation)

**Grid data is NOT preprocessed:**
* Lat/lon grids are fetched directly from THREDDS at runtime
* This avoids shipping large GeoJSON files (150+ MB for GBR1)
* Ensures grid data is always current

**Tools DO NOT:**
* Run in the browser
* Deploy or upload files
* Modify source data (NetCDF, shapefiles)

### 1.3 Technology Stack

**Recommended:**
* **Python 3.8+** - Primary scripting language
* **xarray** - NetCDF file reading
* **geopandas** - Shapefile processing
* **shapely** - Geometry operations
* **geojson** - GeoJSON generation

**Installation:**

```bash
pip install xarray netCDF4 geopandas shapely geojson
```

---

## 2. Boundary File Generation

### 2.1 Purpose

Boundary GeoJSON files enable fast initial site validation in Step 1 (Sites) before the full grid is loaded from THREDDS in Step 2.

### 2.2 Source Data

**Download URL:**  
https://nextcloud.eatlas.org.au/s/HnXoAzPBtriY8J7/download/GBR_AIMS_eReefs-grid-shapefiles.zip

**Citation:**  
Lawrey, E. (2020). eReefs GBR1 and GBR4 model boundary and grid in shapefile format (AIMS) [Data set]. eAtlas. https://doi.org/10.26274/8YZC-KK74

**License:**  
Creative Commons Attribution 4.0 International

### 2.3 Boundary Files in Source

The source zip includes pre-generated boundary files:

* `GBR_AIMS_eReefs-grid-shapefiles_GBR1-hydro-v2_ld-boundary.geojson` (low detail)
* `GBR_AIMS_eReefs-grid-shapefiles_GBR4-hydro-v2_ld-boundary.geojson` (low detail)

These can be copied directly to `assets/data/` if sufficiently simplified.

### 2.4 Processing Script: `generate_boundaries.py`

**Purpose:** Generate simplified boundary GeoJSON if source boundaries are too detailed.

**Location:** `scripts/generate_boundaries.py`

**Usage:**

```bash
python scripts/generate_boundaries.py \
  --input path/to/GBR_AIMS_eReefs-grid-shapefiles_GBR4-hydro-v2_boundary.shp \
  --output ../assets/data/GBR4_boundary.geojson \
  --simplify-tolerance 0.01
```

**Parameters:**

| Parameter | Required | Description |
|-----------|----------|-------------|
| `--input` | Yes | Path to boundary shapefile |
| `--output` | Yes | Output GeoJSON path |
| `--simplify-tolerance` | No | Douglas-Peucker tolerance (default: 0.01) |

### 2.5 Output Structure

**Location:** `assets/data/GBR4_boundary.geojson`

```json
{
  "type": "Feature",
  "geometry": {
    "type": "Polygon",
    "coordinates": [...]
  },
  "properties": {
    "model": "GBR4",
    "description": "Outer boundary of GBR4 model domain"
  }
}
```

### 2.6 Grid Shapefiles (No Longer Needed)

The full grid shapefiles are NOT converted to GeoJSON:
* `GBR_AIMS_eReefs-grid-shapefiles_GBR1-hydro-v2.shp` (150MB) - NOT needed
* `GBR_AIMS_eReefs-grid-shapefiles_GBR4-hydro-v2.shp` (15MB) - NOT needed

Instead, lat/lon grids are fetched directly from THREDDS at runtime via OpenDAP. This avoids:
* Large repository size (150+ MB for GBR1 GeoJSON)
* Version drift between shapefiles and model data
* Complex tile generation and optimization

---

## 3. Model Metadata Extraction

### 3.1 Purpose

Extract model metadata from a sample NetCDF file to populate configuration JSON.

### 3.2 Script: `extract_model_config.py`

**Usage:**

```bash
python scripts/extract_model_config.py \
  --input /path/to/sample.nc \
  --model-id gbr1_hydro_v2 \
  --model-name "GBR1 Hydro v2" \
  --output ../config/models.json \
  --append
```

**Parameters:**

| Parameter | Required | Description |
|-----------|----------|-------------|
| `--input` | Yes | Path to sample NetCDF file |
| `--model-id` | Yes | Unique model identifier |
| `--model-name` | Yes | Display name for UI |
| `--output` | Yes | Output JSON file path |
| `--append` | No | Append to existing config (vs overwrite) |

### 3.3 Extraction Algorithm

**Steps:**

1. **Open NetCDF file** using xarray
2. **Extract dimensions:**
   * Time dimension (name, units, start/end)
   * Depth dimension (values, ordering)
   * Spatial dimensions (i, j names)
3. **Extract variables:**
   * Variable names and long_names
   * Units
   * Dimensions for each variable
4. **Extract global attributes:**
   * Title, description
   * Conventions
5. **Generate configuration JSON entry**

**Pseudocode:**

```python
import xarray as xr
import json
from datetime import datetime

def extract_model_config(nc_path, model_id, model_name):
    # Open NetCDF
    ds = xr.open_dataset(nc_path)
    
    # Extract time info
    time_var = ds['time']
    time_units = time_var.attrs.get('units', 'hours since 1990-01-01 00:00:00')
    time_start = str(time_var.values[0])[:10]  # ISO date
    time_end = str(time_var.values[-1])[:10]
    
    # Extract depths
    if 'zc' in ds.dims or 'k' in ds.dims:
        depth_var = ds['zc'] if 'zc' in ds else ds['k']
        depths = depth_var.values.tolist()
    else:
        depths = None
    
    # Extract variables
    variables = []
    for var_name, var in ds.data_vars.items():
        # Skip coordinate variables
        if var_name in ['time', 'zc', 'k', 'latitude', 'longitude']:
            continue
        
        var_config = {
            'id': var_name,
            'name': var.attrs.get('long_name', var_name),
            'dimensions': list(var.dims),
            'depthDependent': 'zc' in var.dims or 'k' in var.dims,
            'units': var.attrs.get('units', ''),
            'description': var.attrs.get('long_name', '')
        }
        variables.append(var_config)
    
    # Build config entry
    config = {
        'id': model_id,
        'name': model_name,
        'status': 'active',
        'description': ds.attrs.get('title', ''),
        'opendap': {
            'endpoint': '',  # Must be filled manually
            'asciiSupported': True
        },
        'time': {
            'startDate': time_start,
            'endDate': time_end,
            'timeZone': 'Australia/Brisbane',
            'indexing': 'continuous',
            'units': time_units
        },
        'depths': {
            'values': depths,
            'indexMapping': 'exact'
        } if depths else None,
        'grid': {
            'type': 'curvilinear',
            'gridId': f'{model_id}_grid',
            'tileLayout': [8, 8]
        },
        'variables': variables,
        'sizeEstimation': {
            'approxRowSizeBytes': 176,  # Must be calculated
            'thresholds': {
                'small': 500,
                'medium': 10000
            }
        },
        'links': {
            'modelOutputs': '',  # Must be filled manually
            'skillAssessment': ''  # Must be filled manually
        },
        'licence': {
            'name': 'Creative Commons Attribution 4.0',
            'url': 'http://creativecommons.org/licenses/by/4.0/'
        }
    }
    
    ds.close()
    return config
```

### 3.4 Manual Review Required

**The script generates a template configuration.** The following fields require manual entry:

* `opendap.endpoint` - OpenDAP URL
* `description` - Human-readable model description
* `links.modelOutputs` - URL to visualization
* `links.skillAssessment` - URL to skill assessment
* `sizeEstimation.approxRowSizeBytes` - Calculate from sample data

---

## 4. Configuration File Generation

### 4.1 Complete Workflow

**Steps to add a new model:**

1. **Extract model metadata:**
   ```bash
   python scripts/extract_model_config.py \
     --input /path/to/sample.nc \
     --model-id gbr1_hydro_v2 \
     --model-name "GBR1 Hydro v2" \
     --output ../config/models.json \
     --append
   ```

2. **Manual review:**
   * Edit `config/models.json`
   * Fill in missing fields (URLs, descriptions)
   * Verify variable list
   * Test in application

3. **Commit to repository:**
   ```bash
   git add config/
   git commit -m "Add GBR1 Hydro v2 configuration"
   ```

### 4.2 Directory Structure After Processing

```
config/
├── models.json
└── grids/
    ├── gbr1_curvilinear.json
    └── gbr4_curvilinear.json

assets/
└── data/
    ├── GBR4_boundary.geojson
    └── GBR1_boundary.geojson
``` 

(Note: Static tile directories `assets/data/grids/tiles/...` are NOT used.)

---

## 5. [DEPRECATED] File Size Optimization

*Section removed.* 
The "Live Fetch" strategy renders static tile optimization unnecessary as grids are loaded dynamically from THREDDS.

## 6. Deployment Considerations

### 6.1 GitHub Pages Configuration

**Enable gzip compression** (automatic for text files including .geojson)

**Set CORS headers** if needed:

```yaml
# .github/workflows/deploy.yml
- name: Deploy to GitHub Pages
  uses: peaceiris/actions-gh-pages@v3
  with:
    github_token: ${{ secrets.GITHUB_TOKEN }}
    publish_dir: ./
    cname: extraction.ereefs.org.au  # Optional custom domain
```

### 6.2 Cache Strategy

**HTTP Cache Headers:**

```
Cache-Control: public, max-age=31536000, immutable
```

* Grid tiles never change (versioned by model)
* Use long cache times
* Implement versioning if updates needed

### 6.3 Versioning Strategy

When updating grid tiles:

* Version in filename: `tile_0_0_v2.geojson`
* Or version in path: `v2/tiles/tile_0_0.geojson`
* Update configuration to point to new version

---

## 7. Testing and Validation

### 7.1 Validation Script: `validate_config.py`

**Purpose:** Ensure generated configuration is valid and complete.

```bash
python scripts/validate_config.py --config ../config/models.json
```

**Checks:**
* JSON schema validation
* All required fields present
* Grid tile files exist
* Coordinate ranges valid
* Variables have required attributes

### 7.2 Visual Testing

**Script:** `preview_grid.py`

Generate a preview map showing grid tiles:

```bash
python scripts/preview_grid.py \
  --grid ../assets/data/grids/tiles/gbr1/ \
  --output preview.html
```

Opens interactive Leaflet map showing:
* All tile boundaries
* Sample grid cells
* Bounding boxes

---

## Related Documents

* **[03-configuration-schema.md](03-configuration-schema.md)** - Configuration file format
* **[04-data-processing.md](04-data-processing.md)** - How grid tiles are used

---

**Navigation:** Return to [00-index.md](00-index.md) for specification overview.
Assets should use long cache times
* Configuration files (`models.json`) should have shorter cache times or be busted with query params.

---

## 7. Testing and Validation

### 7.1 Validation Script: `validate_config.py`

**Purpose:** Ensure generated configuration is valid and complete.

```bash
python scripts/validate_config.py --config ../config/models.json
```

**Checks:**
* JSON schema validation
* All required fields present
* Coordinate ranges valid
* Variables have required attribut