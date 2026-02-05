# 06 - Output Specification

**Part of:** [eReefs Data Extraction Tool Specification](00-index.md)  
**Status:** Draft  
**Last Updated:** February 5, 2026

---

## Table of Contents

1. [CSV Output Format](#1-csv-output-format)
2. [Metadata File](#2-metadata-file)
3. [Time Zone Handling](#3-time-zone-handling)
4. [Multi-Resolution Output](#4-multi-resolution-output)

---

## 1. CSV Output Format

### 1.1 Long Format Structure

The output CSV uses a long (tidy) format with one observation per row. This format is flexible for analysis tools and clearly separates dimensions from values.

The column structure differs between native resolution and aggregated output to reflect the semantic difference between a time snapshot and a time period.

### 1.2 Native Resolution Columns

For data at the model's native temporal resolution (hourly snapshots or daily snapshots):

| Column | Type | Description | Format |
|--------|------|-------------|--------|
| `datetime` | String | ISO 8601 timestamp of the observation | `2019-01-01T00:00` |
| `variable` | String | Variable identifier from model configuration | `temp`, `salt` |
| `depth` | String | Depth value in metres. Empty string for non-depth-dependent variables | `-2.35`, `` (empty) |
| `site_name` | String | User-provided site name from imported CSV | `Myrmidon Reef` |
| `latitude` | Number | Site latitude (6 decimal places) | `-18.265599` |
| `longitude` | Number | Site longitude (6 decimal places) | `147.389028` |
| `value` | Number | Extracted value (6 significant figures). Empty for NaN | `25.4321`, `` (empty) |
| `distance_km` | Number | Distance from site coordinates to nearest grid cell centre (km) | `0.42` |
| `interpolation` | String | Interpolation/extrapolation method used | `nearest`, `bilinear`, `idw` |

### 1.3 Aggregated Output Columns

When temporal aggregation is selected, the time representation changes to a period with start and end bounds, and statistics columns replace the single `value` column:

| Column | Type | Description | Format |
|--------|------|-------------|--------|
| `start_datetime` | String | ISO 8601 timestamp of aggregation period start | `2019-01-01T00:00` |
| `end_datetime` | String | ISO 8601 timestamp of aggregation period end | `2019-01-01T23:00` |
| `variable` | String | Variable identifier from model configuration | `temp`, `salt` |
| `depth` | String | Depth value in metres. Empty string for non-depth-dependent variables | `-2.35`, `` (empty) |
| `site_name` | String | User-provided site name from imported CSV | `Myrmidon Reef` |
| `latitude` | Number | Site latitude (6 decimal places) | `-18.265599` |
| `longitude` | Number | Site longitude (6 decimal places) | `147.389028` |
| `mean` | Number | Arithmetic mean of values in aggregation period (always included) | `25.4254` |
| `median` | Number | Median value (optional, user-selected) | `25.4201` |
| `min` | Number | Minimum value (optional, user-selected) | `24.8901` |
| `max` | Number | Maximum value (optional, user-selected) | `26.0123` |
| `p5` | Number | 5th percentile (optional, user-selected) | `24.9876` |
| `p95` | Number | 95th percentile (optional, user-selected) | `25.9543` |
| `distance_km` | Number | Distance from site coordinates to nearest grid cell centre (km) | `0.42` |
| `interpolation` | String | Interpolation/extrapolation method used | `nearest`, `bilinear`, `idw` |

**Note:** Users select which statistics to include. At minimum, `mean` is always included for aggregated output. Only selected statistics appear as columns.

### 1.4 Example: Native Temporal Resolution

Native resolution data represents instantaneous snapshots at each timestamp:

```csv
datetime,variable,depth,site_name,latitude,longitude,value,distance_km,interpolation
2019-01-01T00:00,temp,-2.35,Myrmidon Reef,-18.265599,147.389028,25.4321,0.42,nearest
2019-01-01T01:00,temp,-2.35,Myrmidon Reef,-18.265599,147.389028,25.4187,0.42,nearest
2019-01-01T02:00,temp,-2.35,Myrmidon Reef,-18.265599,147.389028,25.4098,0.42,nearest
```

### 1.5 Example: Daily Aggregation

Daily aggregation shows the period bounds explicitly:

```csv
start_datetime,end_datetime,variable,depth,site_name,latitude,longitude,mean,min,max,distance_km,interpolation
2019-01-01T00:00,2019-01-01T23:00,temp,-2.35,Myrmidon Reef,-18.265599,147.389028,25.4254,24.8901,26.0123,0.42,nearest
2019-01-02T00:00,2019-01-02T23:00,temp,-2.35,Myrmidon Reef,-18.265599,147.389028,25.5102,25.1234,25.9876,0.42,nearest
2019-01-03T00:00,2019-01-03T23:00,temp,-2.35,Myrmidon Reef,-18.265599,147.389028,25.6011,25.2345,26.1234,0.42,nearest
```

### 1.6 Example: Monthly Aggregation

Monthly aggregation handles variable month lengths unambiguously:

```csv
start_datetime,end_datetime,variable,depth,site_name,latitude,longitude,mean,distance_km,interpolation
2019-01-01T00:00,2019-01-31T23:00,temp,-2.35,Myrmidon Reef,-18.265599,147.389028,25.6721,0.42,nearest
2019-02-01T00:00,2019-02-28T23:00,temp,-2.35,Myrmidon Reef,-18.265599,147.389028,26.1234,0.42,nearest
2019-03-01T00:00,2019-03-31T23:00,temp,-2.35,Myrmidon Reef,-18.265599,147.389028,25.8765,0.42,nearest
```

### 1.7 Numeric Precision

All numeric values are formatted with consistent precision:

| Column | Precision | Format |
|--------|-----------|--------|
| Latitude/Longitude | 6 decimal places | `147.389028` |
| Depth | 2 decimal places | `-2.35` |
| Values (all statistics) | 6 significant figures | `25.4321` |
| Distance | 2 decimal places | `0.42` |

**Implementation Note:**

```javascript
// JavaScript formatting
latitude.toFixed(6)
depth.toFixed(2)
value.toPrecision(6)
distance.toFixed(2)
```

### 1.8 NaN Handling

NaN values occur when:

* The grid cell is over land
* The requested depth exceeds the water column depth at that location
* The site falls outside the model domain
* Source data contains missing values

#### Representation Options Considered

| Option | Pros | Cons |
|--------|------|------|
| Empty cell | Clean, common convention | Some tools interpret as zero |
| `NaN` string | Explicit, familiar to scientists | Column detected as text in Excel |
| `-9999` | Numeric, common in oceanography | Could be confused with real data |
| `NA` | R convention | Column detected as text |

#### Decision: Empty Cell

Use **empty cell** as the primary representation. This is the most compatible with spreadsheet software and analysis tools. The metadata file documents this convention explicitly.

**Example:**

```csv
datetime,variable,depth,site_name,latitude,longitude,value,distance_km,interpolation
2019-01-01T00:00,temp,-2.35,Site 1,-18.265599,147.389028,25.4321,0.42,nearest
2019-01-01T00:00,temp,-2.35,Site 2,-10.500000,160.000000,,12.34,nearest
```

Site 2 is outside the model domain, so value is empty.

### 1.9 Depth Representation for Non-Depth Variables

Variables that are not depth-dependent (e.g., wind speed, surface elevation) have an **empty string** in the depth column rather than a sentinel value like `99999.9`.

**Example:**

```csv
datetime,variable,depth,site_name,latitude,longitude,value,distance_km,interpolation
2019-01-01T00:00,eta,,Myrmidon Reef,-18.265599,147.389028,0.123,0.42,nearest
2019-01-01T00:00,wspeed_u,,Myrmidon Reef,-18.265599,147.389028,-9.568,0.42,nearest
```

### 1.10 Minimal Provenance in CSV

The CSV includes a minimal header comment for provenance if the metadata file is lost:

```csv
# eReefs Data Extraction
# Model: gbr1_H4p0_ABARRAr2_OBRAN2020_FG2Gv3_Dhnd
# Extracted: 2026-02-05T10:30:00+10:00
# Full metadata: download separately from extraction tool
datetime,variable,depth,site_name,latitude,longitude,value,distance_km,interpolation
...
```

The model identifier is the technical ID that uniquely identifies the data source, enabling lookup of full metadata.

**Comment Lines:**

* Start with `#`
* Maximum 4 lines
* Minimal to avoid bloat
* Reference separate metadata file for complete information

---

## 2. Metadata File

### 2.1 Purpose

The metadata file provides complete provenance and context for the extracted data. It is offered as a separate download to minimise CSV file size while ensuring full documentation is available.

### 2.2 Format

JSON format for machine readability.

### 2.3 Metadata Structure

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
    "resolution": "1 km",
    "source": "https://thredds.nci.org.au/thredds/dodsC/fx3/gbr1_2.0/"
  },
  "parameters": {
    "sites": [
      {
        "name": "Myrmidon Reef",
        "latitude": -18.265599,
        "longitude": 147.389028,
        "gridIndices": {
          "i": 450,
          "j": 320
        },
        "distanceKm": 0.42,
        "interpolationMethod": "bilinear"
      },
      {
        "name": "Lizard Island North",
        "latitude": -14.667,
        "longitude": 145.450,
        "interpolationMethod": "idw",
        "distanceKm": 0.5,
        "contributingCells": [
          { "i": 142, "j": 89, "weight": 0.52 },
          { "i": 143, "j": 89, "weight": 0.28 },
          { "i": 142, "j": 90, "weight": 0.20 }
        ],
        "warning": "Extrapolated from 3 nearby cells"
      }
    ],
    "variables": [
      {
        "id": "temp",
        "name": "Temperature",
        "units": "degrees C",
        "depthDependent": true
      }
    ],
    "depths": [-2.35, -9.0],
    "dateRange": {
      "start": "2020-01-01",
      "end": "2020-01-11"
    },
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
    "url": "http://creativecommons.org/licenses/by/4.0/",
    "text": "This work is licensed under CC BY 4.0. You are free to share and adapt with attribution."
  },
  "conventions": {
    "nanRepresentation": "empty cell",
    "timezone": "Australia/Brisbane",
    "depthConvention": "negative values indicate depth below surface",
    "csvFormat": "long format (tidy data)",
    "numericPrecision": {
      "coordinates": "6 decimal places",
      "depth": "2 decimal places",
      "values": "6 significant figures",
      "distance": "2 decimal places"
    }
  },
  "processing": {
    "downloadTimestamp": "2026-02-05T10:30:00+10:00",
    "totalChunks": 18,
    "totalRows": 5280,
    "estimatedSizeMB": 0.95
  }
}
```

### 2.4 Field Definitions

#### Extraction Section

| Field | Description |
|-------|-------------|
| `tool` | Application name |
| `version` | Application version (semantic versioning) |
| `timestamp` | When extraction completed (ISO 8601 with timezone) |
| `jobTitle` | User-provided job title |

#### Model Section

| Field | Description |
|-------|-------------|
| `id` | Technical model identifier (from configuration) |
| `name` | Display name |
| `description` | Model description |
| `resolution` | Spatial resolution (human-readable) |
| `source` | OpenDAP endpoint URL |

#### Parameters Section

Documents user selections:

* **sites:** Array of site objects with coordinates and grid mapping
  * `gridIndices`: Present for `nearest` and `bilinear` methods
  * `contributingCells`: Present for `idw` (extrapolated) sites with weights
  * `interpolationMethod`: `nearest`, `bilinear`, or `idw`
  * `warning`: Present for extrapolated sites
* **variables:** Array of variable objects with metadata
* **depths:** Array of depth values (metres, negative = below surface)
* **dateRange:** Start and end dates (ISO 8601)
* **temporalResolution:** `"hourly"`, `"daily"`, or `"monthly"`
* **interpolation:** Default method: `"nearest"` or `"bilinear"`
* **extrapolationEnabled:** Whether extrapolation was allowed for nearshore sites

#### Aggregation Section

Only relevant if temporal aggregation selected:

* **enabled:** `true` if aggregation performed
* **period:** `"daily"` or `"monthly"`
* **statistics:** Array of statistics included (e.g., `["mean", "max"]`)

#### Licence Section

Full licence information for data:

* **name:** Licence name
* **url:** Link to full licence text
* **text:** Brief summary of licence terms

#### Conventions Section

Documents data format conventions:

* **nanRepresentation:** How NaN values are represented
* **timezone:** IANA timezone identifier
* **depthConvention:** Sign convention for depth values
* **csvFormat:** Data structure description
* **numericPrecision:** Precision for each numeric column type

#### Processing Section

Technical metadata about the extraction:

* **downloadTimestamp:** When download completed
* **totalChunks:** Number of chunks downloaded
* **totalRows:** Number of rows in CSV
* **estimatedSizeMB:** Approximate file size

### 2.5 Filename Convention

Metadata filename matches CSV filename with `.json` extension:

* CSV: `gbr1_temperature_jan2020.csv`
* Metadata: `gbr1_temperature_jan2020_metadata.json`

---

## 3. Time Zone Handling

### 3.1 Model Time Zone

Model time zones are specified in configuration (see [03-configuration-schema.md](03-configuration-schema.md)):

* GBR models use `Australia/Brisbane` (AEST, UTC+10, no daylight saving)
* This is documented in the model information panel

### 3.2 UI Date Pickers

* Date pickers display dates in the model's time zone
* No time-of-day selection (dates only)
* Start date: 00:00 in model time zone
* End date: 23:59 in model time zone (inclusive)

### 3.3 Output Timestamps

**Internal Storage & Output:**
* All timestamps in CSV and metadata files are **UTC**.
* Format: ISO 8601 with `Z` suffix (e.g., `2020-01-01T00:00Z`).
* This ensures unambiguous interpretation by analysis tools (Python, R, Excel).

**User Interface Display:**
* The UI displays dates in **local time (UTC+10 / AEST)** to align with daily model files.
* When a user selects a date (e.g., "Jan 1"), it implies `Jan 1 00:00 AEST` to `Jan 1 23:59 AEST`.
* The application converts these selection bounds to UTC for data extraction and storage.

**Rationale:**
* **Storage/Output:** UTC is the standard for data exchange. `T00:00` without offset is ambiguous and often interpreted as local machine time, leading to errors.
* **Selection:** Users think in "days" relative to the reef (AEST). Aligning UI to AEST ensures that requesting "one day" matches the daily model file boundaries, maximizing efficient chunking.

### 3.4 Timezone Consistency

* **CSV/Metadata:** Always UTC (`Z`).
* **UI Controls:** Always AEST (UTC+10).
* **Metadata File:** Explicitly documents the AEST convention for the source model, but timestamps in the file remains UTC.

---

## 4. Multi-Resolution Output

### 4.1 Purpose

After download completes, users may generate multiple CSV outputs from the same stored data without re-downloading.

### 4.2 Output Options

From a completed job with hourly data, users can download:

1. **Hourly CSV** - Native resolution data
2. **Daily aggregate CSV** - Aggregated to daily with selected statistics
3. **Monthly aggregate CSV** - Aggregated to monthly with selected statistics

**UI Presentation:**

Dropdown menu on "Download CSV" button:

```
[ Download CSV ▼ ]
  ├─ Hourly data
  ├─ Daily aggregate
  └─ Monthly aggregate
```

### 4.3 Implementation Flow

**Step 1: User clicks desired output option**

```javascript
async function downloadCSV(jobId, outputType) {
  // outputType: 'hourly', 'daily', 'monthly'
  
  // Load job and all chunks from IndexedDB
  const job = await db.jobs.get(jobId);
  const chunks = await db.chunks.where('jobId').equals(jobId).toArray();
  
  // Reconstruct full time series
  const timeSeries = reconstructTimeSeries(job, chunks);
  
  // Generate CSV based on output type
  let csv;
  if (outputType === 'hourly') {
    csv = generateNativeCSV(timeSeries, job);
  } else if (outputType === 'daily') {
    const aggregated = aggregateDaily(timeSeries, job.aggregationStats);
    csv = generateAggregatedCSV(aggregated, job, 'daily');
  } else if (outputType === 'monthly') {
    const aggregated = aggregateMonthly(timeSeries, job.aggregationStats);
    csv = generateAggregatedCSV(aggregated, job, 'monthly');
  }
  
  // Trigger download
  downloadFile(csv, generateFilename(job, outputType));
}
```

**Step 2: Reconstruct time series from chunks**

```javascript
function reconstructTimeSeries(job, chunks) {
  // Sort chunks by index
  chunks.sort((a, b) => a.chunkIndex - b.chunkIndex);
  
  const timeSeries = {
    // Structure: variable -> depth -> site -> [{timestamp, value}, ...]
  };
  
  for (const chunk of chunks) {
    for (const [varId, depthData] of Object.entries(chunk.data)) {
      if (!timeSeries[varId]) timeSeries[varId] = {};
      
      for (const [depth, siteData] of Object.entries(depthData)) {
        if (!timeSeries[varId][depth]) timeSeries[varId][depth] = {};
        
        for (const [siteName, values] of Object.entries(siteData)) {
          if (!timeSeries[varId][depth][siteName]) {
            timeSeries[varId][depth][siteName] = [];
          }
          
          // Append values with timestamps
          for (let i = 0; i < values.length; i++) {
            timeSeries[varId][depth][siteName].push({
              timestamp: chunk.timestamps[i],
              value: values[i]
            });
          }
        }
      }
    }
  }
  
  return timeSeries;
}
```

**Step 3: Generate CSV with appropriate format**

See §1 for CSV format details.

### 4.4 Filename Convention

Filenames generated from job title (sanitized) + output type:

* Job title: "GBR1 Temperature Jan 2020"
* Hourly: `gbr1_temperature_jan2020_hourly.csv`
* Daily: `gbr1_temperature_jan2020_daily.csv`
* Monthly: `gbr1_temperature_jan2020_monthly.csv`

**Sanitization:**

* Convert to lowercase
* Replace spaces with underscores
* Remove special characters (keep alphanumeric, underscore, hyphen)
* Truncate to 50 characters

```javascript
function sanitizeFilename(title) {
  return title
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_-]/g, '')
    .substring(0, 50);
}
```

### 4.5 Performance Considerations

* **Small jobs (< 10,000 rows):** Generate CSV immediately in main thread
* **Medium jobs (10,000 - 100,000 rows):** Use Web Worker to avoid UI freeze
* **Large jobs (> 100,000 rows):** Show progress indicator during generation

**Web Worker Pattern:**

```javascript
// Main thread
const worker = new Worker('csv-generator.js');
worker.postMessage({job, chunks, outputType});
worker.onmessage = (e) => {
  const csvBlob = e.data;
  downloadFile(csvBlob, filename);
};

// Worker thread (csv-generator.js)
self.onmessage = (e) => {
  const {job, chunks, outputType} = e.data;
  const csv = generateCSV(job, chunks, outputType);
  self.postMessage(csv);
};
```

---

## Related Documents

* **[01-architecture-overview.md](01-architecture-overview.md)** - System architecture
* **[02-ui-ux-specification.md](02-ui-ux-specification.md)** - Download Manager UI
* **[03-configuration-schema.md](03-configuration-schema.md)** - Model metadata
* **[04-data-processing.md](04-data-processing.md)** - Temporal aggregation rules
* **[05-storage-recovery.md](05-storage-recovery.md)** - Chunk storage structure

---

**Next:** See [07-visual-assets.md](07-visual-assets.md) for branding and assets.
