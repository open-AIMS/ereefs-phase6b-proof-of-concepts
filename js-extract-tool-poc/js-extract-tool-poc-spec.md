# JavaScript Point Extraction Tool - Proof of Concept Specification

## Document Purpose

This specification defines the proof of concept (PoC) implementation for a browser-based point data extraction tool that downloads oceanographic data from NCI THREDDS OPeNDAP services. The PoC aims to validate two key technical questions:

1. Can a JavaScript application hosted on GitHub Pages successfully download data from NCI's OPeNDAP service?
2. Can the application use browser-based persistent storage (IndexedDB) to enable resumable downloads that survive browser restarts?

---

## Objectives

### Primary Goals

1. **Demonstrate CORS compatibility**: Confirm that fetch requests from a static site (GitHub Pages) to NCI THREDDS are not blocked by CORS policies.

2. **Demonstrate chunked downloads**: Show that large time-series extractions can be broken into smaller requests that complete reliably.

3. **Demonstrate persistence and resume**: Show that partial downloads are stored in IndexedDB and can be resumed after a browser restart.

4. **Generate output**: Produce a downloadable CSV file from the accumulated chunks.

### Out of Scope for PoC

- Latitude/longitude to grid index (i, j) mapping
- Depth value to k-index mapping
- Time value to time-index mapping
- Multiple variables in a single job
- Multiple locations in a single job
- Binary OPeNDAP format (.dods) parsing
- Production-quality error handling and UI

---

## Technical Context

### Target Dataset

- **Endpoint**: `https://thredds.nci.org.au/thredds/dodsC/fx3/GBR4_H4p0_ABARRAr2_OBRAN2020_FG2Gv3_Dhnd.ncml`
- **Model**: GBR4 Hydro v4
- **Variable**: `temp` (temperature)
- **Data format**: ASCII (`.ascii` suffix)

### Hardcoded Test Parameters

| Parameter | Value | Notes |
|-----------|-------|-------|
| i (x-index) | 285 | Davies Reef location |
| j (y-index) | 39 | Davies Reef location |
| k (depth index) | 40 | Corresponds to -8.8 m depth |
| Short time range | 81816:81839 | 24 time steps, 1 Jan 2020, 1 hour intervals |
| Long time range | 81816:86135 | ~4320 time steps (~6 minutes download time) |

### Request URL Format

```
{endpoint}.ascii?{variable}[{timeStart}:1:{timeEnd}][{k}:1:{k}][{j}:1:{j}][{i}:1:{i}]
```

Example:
```
https://thredds.nci.org.au/thredds/dodsC/fx3/GBR4_H4p0_ABARRAr2_OBRAN2020_FG2Gv3_Dhnd.ncml.ascii?temp[81816:1:81839][40:1:40][39:1:39][285:1:285]
```

---

## Architecture

### File Structure

```
ereefs-phase6b-poc/
├── index.html                  # Landing page listing available PoCs
├── js-extract-tool/            # Folder for this specific tool
│   ├── index.html              # Main HTML page with UI structure
│   ├── app.js                  # Application logic (job management, UI updates)
│   ├── opendap.js              # OPeNDAP fetch and ASCII parsing
│   ├── storage.js              # IndexedDB operations
│   └── styles.css              # Basic styling
└── js-extract-tool-poc-spec.md # This specification
```

### Component Responsibilities

#### index.html
- Page structure and layout
- UI elements (buttons, progress display, status area)
- Script includes

#### app.js
- Application state management
- UI event handlers
- Job orchestration (start, pause, resume, cancel)
- Progress updates
- CSV generation and download

#### opendap.js
- Construct OPeNDAP ASCII request URLs
- Execute fetch requests with retry logic
- Parse ASCII response format into structured data
- Extract time and value arrays from response

#### storage.js
- IndexedDB initialization and schema management
- Job CRUD operations
- Chunk storage and retrieval
- Query for incomplete jobs

#### styles.css
- Basic layout styling
- Progress bar styling
- Status message styling

---

## Data Model

### IndexedDB Database

**Database name**: `ereefs-extract-poc`  
**Version**: 1

### Object Stores

#### `jobs` Store

Stores metadata about extraction jobs.

| Field | Type | Description |
|-------|------|-------------|
| `jobId` | string (key) | UUID for the job (generated via `crypto.randomUUID()`) |
| `dataset` | string | Dataset endpoint URL |
| `variable` | string | Variable name (e.g., "temp") |
| `i` | number | Grid x-index |
| `j` | number | Grid y-index |
| `k` | number | Depth index |
| `timeStart` | number | Start time index |
| `timeEnd` | number | End time index |
| `chunkSize` | number | Time steps per chunk |
| `totalChunks` | number | Total number of chunks |
| `status` | string | "in-progress" \| "complete" \| "cancelled" |
| `createdAt` | number | Timestamp (ms since epoch) |
| `completedAt` | number \| null | Timestamp when completed |

#### `chunks` Store

Stores downloaded data chunks.

| Field | Type | Description |
|-------|------|-------------|
| `id` | string (key) | Composite: `{jobId}-{chunkIndex}` |
| `jobId` | string (indexed) | Reference to parent job |
| `chunkIndex` | number | Zero-based chunk sequence number |
| `timeStart` | number | Start time index for this chunk |
| `timeEnd` | number | End time index for this chunk |
| `data` | array | Array of `{timeIndex: number, value: number}` |
| `downloadedAt` | number | Timestamp when chunk was saved |

**Index**: `jobId` for querying all chunks belonging to a job.

---

## User Interface

### Layout

```
┌─────────────────────────────────────────────────────────────┐
│  NCI THREDDS Point Extraction - Proof of Concept           │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Test Actions                                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ Short Test   │  │ Long Test    │  │ Clear Data   │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│                                                             │
│  ─────────────────────────────────────────────────────────  │
│                                                             │
│  Status: Idle                                               │
│                                                             │
│  Progress: [████████████░░░░░░░░░░░░░░░░░░] 40% (4/10)     │
│                                                             │
│  Chunk Log:                                                 │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ [12:34:56] Chunk 1/10 complete (120 points, 8.2s)   │   │
│  │ [12:35:04] Chunk 2/10 complete (120 points, 7.9s)   │   │
│  │ [12:35:12] Chunk 3/10 downloading...                │   │
│  │                                                     │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌──────────────────┐                                      │
│  │ Download CSV     │  (enabled when complete)             │
│  └──────────────────┘                                      │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│  Resume Panel (shown when incomplete job found)            │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ ⚠ Found incomplete job: temp extraction             │   │
│  │   Started: 2026-02-04 12:30:00                      │   │
│  │   Progress: 4/10 chunks complete                    │   │
│  │                                                     │   │
│  │   ┌──────────┐  ┌──────────┐                       │   │
│  │   │ Resume   │  │ Discard  │                       │   │
│  │   └──────────┘  └──────────┘                       │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### UI States

| State | Status Text | Buttons Enabled | Notes |
|-------|-------------|-----------------|-------|
| Idle | "Idle" | Short Test, Long Test, Clear Data | Initial state |
| Downloading | "Downloading chunk X/Y..." | None (or Cancel) | Active download |
| Paused | "Paused" | Resume, Cancel | Future enhancement |
| Complete | "Complete - X points extracted" | Download CSV, Clear Data | Job finished |
| Error | "Error: {message}" | Retry, Clear Data | After failure |
| Resume Prompt | "Found incomplete job" | Resume, Discard | On page load |

---

## Functional Specifications

### F1: Initialisation

**On page load:**

1. Initialise IndexedDB connection
2. Query for jobs with `status = "in-progress"`
3. If incomplete jobs are found:
   - Select the most recently created job (based on `createdAt`)
   - Show resume panel with job details
   - Wait for user action (Resume or Discard)
4. If no incomplete job:
   - Show normal idle state

### F2: Start Short Test

**Trigger**: User clicks "Short Test" button

**Parameters**:
- Time range: 81816 to 81839 (24 steps)
- No chunking (single request)

**Process**:
1. Create job record in IndexedDB
2. Construct OPeNDAP URL
3. Execute fetch request
4. Parse ASCII response
5. Store as single chunk
6. Mark job complete
7. Enable CSV download

### F3: Start Long Test

**Trigger**: User clicks "Long Test" button

**Parameters**:
- Time range: 81816 to 86135 (~4320 steps)
- Chunk size: 150 time steps (targeting ~10 second downloads based on observed 48s for 720 steps)

**Process**:
1. Calculate chunks:
   - Total time steps: 4320
   - Chunk size: 150
   - Total chunks: 29
2. Create job record in IndexedDB
3. For each chunk (sequentially):
   a. Update UI: "Downloading chunk X/Y..."
   b. Construct OPeNDAP URL for chunk range
   c. Execute fetch with retry logic
   d. Parse ASCII response
   e. Store chunk in IndexedDB
   f. Update progress bar
   g. Log completion to chunk log
4. Mark job complete
5. Enable CSV download

### F4: Resume Incomplete Job

**Trigger**: User clicks "Resume" in resume panel

**Process**:
1. Load job record from IndexedDB
2. Query completed chunks for job
3. Determine next chunk index
4. Continue from F3 step 3, starting at next chunk
5. Hide resume panel, show progress UI

### F5: Discard Incomplete Job

**Trigger**: User clicks "Discard" in resume panel

**Process**:
1. Delete all chunks for job from IndexedDB
2. Delete job record from IndexedDB
3. Hide resume panel
4. Show idle state

### F6: Download CSV

**Trigger**: User clicks "Download CSV" button

**Process**:
1. Load all chunks for completed job from IndexedDB
2. Sort by chunk index
3. Generate CSV content:
   ```
   time_index,temp
   81816,25.432
   81817,25.418
   ...
   ```
4. Create Blob and trigger download
5. Filename: `{variable}_{i}_{j}_{k}_{timeStart}-{timeEnd}.csv`

### F7: Clear Data

**Trigger**: User clicks "Clear Data" button

**Process**:
1. Confirm with user: "Delete all stored data?"
2. Clear all records from `jobs` store
3. Clear all records from `chunks` store
4. Reset UI to idle state

---

## Technical Specifications

### T1: OPeNDAP ASCII Response Parsing

**Input format** (example):
```
Dataset {
    Float32 temp[time = 24][k = 1][j = 1][i = 1];
} fx3/GBR4_H4p0_ABARRAr2_OBRAN2020_FG2Gv3_Dhnd.ncml;
---------------------------------------------
temp.temp[24][1][1][1]
[0][0][0], 25.4321
[1][0][0], 25.4187
[2][0][0], 25.4052
...
```

**Parsing requirements**:
- The parser must be robust to varying ASCII output dimensionality.
- Multi-dimensional requests (e.g., `temp[T][1][1][1]`) may return lines with 3 or 4 index brackets (e.g., `[t][0][0], val` or `[t][0][0][0], val`).
- The generic pattern for data lines is: `[index1][index2]...[indexN], value`
- For this PoC, we extract only the **first index** (corresponding to time) and the **value**.
- We ignore the header and variable declaration lines.

**Parsing steps**:
1. Split response at `---------------------------------------------`
2. Discard header (before separator)
3. Parse data section line by line
4. Identify data lines (lines starting with `[` and containing `,`)
5. Extract the content of the *first* bracket pair as `timeIndex`
6. Extract the value after the last comma as `value`
7. Return array of `{timeIndex, value}` objects

**Parser function signature**:
```javascript
function parseAsciiResponse(text, baseTimeIndex) → Array<{timeIndex: number, value: number}>
```

### T2: Retry Logic

**Configuration**:
- Max retries: 3
- Initial delay: 1000 ms
- Backoff multiplier: 2
- Max delay: 8000 ms

**Retry sequence**: 1s → 2s → 4s → fail

**Retryable conditions**:
- Network error (fetch throws)
- HTTP 5xx status codes
- HTTP 429 (rate limited)

**Non-retryable conditions**:
- HTTP 4xx (except 429)
- Parse error (indicates bad request construction)

**Logging**:
- Console log each retry attempt with reason
- UI log shows "Retrying chunk X (attempt N)..."

### T3: IndexedDB Operations

**Initialisation**:
```javascript
async function initDatabase() → IDBDatabase
```
- Opens database with schema version 1
- Creates object stores if needed
- Returns database reference

**Job operations**:
```javascript
async function createJob(jobData) → string  // returns jobId
async function getJob(jobId) → Job | null
async function updateJobStatus(jobId, status) → void
async function getIncompleteJobs() → Array<Job>
async function deleteJob(jobId) → void
```

**Chunk operations**:
```javascript
async function saveChunk(chunkData) → void
async function getChunksForJob(jobId) → Array<Chunk>
async function getCompletedChunkCount(jobId) → number
async function deleteChunksForJob(jobId) → void
```

### T4: CSV Generation

**Format**:
```csv
time_index,temp
81816,25.432
81817,25.418
```

**Considerations**:
- Handle NaN/missing values (output as empty or "NaN")
- Use sufficient decimal precision (6 decimal places)
- Chunks must be sorted by timeIndex before output

**Implementation**:
```javascript
function generateCSV(job, chunks) → string
function downloadCSV(content, filename) → void  // triggers browser download
```

---

## Error Handling

### Network Errors

| Error Type | Behaviour |
|------------|-----------|
| Fetch network error | Retry with backoff |
| HTTP 5xx | Retry with backoff |
| HTTP 429 | Retry with longer backoff |
| HTTP 4xx | Fail immediately, show error |
| Timeout | Retry with backoff |

### Storage Errors

| Error Type | Behaviour |
|------------|-----------|
| IndexedDB not available | Show error, disable functionality |
| Storage quota exceeded | Show error, suggest clearing data |
| Transaction error | Log and retry once |

### Parse Errors

| Error Type | Behaviour |
|------------|-----------|
| Unexpected ASCII format | Fail job, show error with response excerpt |
| Missing data | Log warning, continue with partial data |

---

## Logging Strategy

### Console Logging

Use `console.log` for detailed debugging:
- Request URLs
- Response status and timing
- Parse results (summary)
- IndexedDB operations
- Retry attempts

Format: `[Component] Message`

Examples:
```
[OPeNDAP] Fetching: https://thredds.nci.org.au/...
[OPeNDAP] Response: 200 OK, 4.2 KB, 8234ms
[Parser] Parsed 720 data points
[Storage] Saved chunk 3 for job abc-123
[Retry] Attempt 2/3 after network error, waiting 2000ms
```

### UI Logging

Chunk log panel shows user-friendly messages:
- Chunk completion with timing
- Retry notifications
- Errors

Format: `[HH:MM:SS] Message`

---

## Testing Checklist

### Local Testing (Python HTTP Server)

1. [ ] Page loads without errors
2. [ ] IndexedDB initialises correctly
3. [ ] Short test completes successfully
4. [ ] Short test data appears in IndexedDB (DevTools)
5. [ ] CSV download works for short test
6. [ ] Long test shows progress updates
7. [ ] Long test chunks appear in IndexedDB as they complete
8. [ ] Refresh page mid-download → resume prompt appears
9. [ ] Resume continues from correct chunk
10. [ ] Discard clears all job data
11. [ ] Clear Data button works
12. [ ] Retry logic works (can test by temporarily blocking network)

### GitHub Pages Testing

1. [ ] Deploy to GitHub Pages
2. [ ] Page loads without CSP errors
3. [ ] Short test completes (no CORS error)
4. [ ] Long test completes
5. [ ] Resume works across page refresh
6. [ ] CSV download works

---

## Performance Considerations

### Request Timing

Based on observed performance:
- 720 time steps = ~48 seconds
- Target chunk size: 150 steps (~10 second download observed may vary)
- Adjust chunk size if timing differs significantly (this will be manual adjustment)

### Memory

- Chunks are stored immediately to IndexedDB, not held in memory
- CSV generation loads all chunks but for ~4320 points this is negligible
- For future scaling, consider streaming CSV generation

### Storage

- Estimated storage per job:
  - Job record: ~500 bytes
  - Per chunk: ~50 bytes overhead + ~20 bytes per data point
  - 4320 points ≈ 100 KB
- Well within browser storage limits

---

## Future Enhancements (Out of Scope)

These are noted for future phases:

1. **Coordinate mapping**: Lat/lon → i,j lookup using precomputed spatial index
2. **Time mapping**: Date/time → time index using dataset metadata
3. **Depth mapping**: Depth value → k index
4. **Multiple variables**: Extract several variables in one job
5. **Multiple locations**: Batch extract for multiple points
6. **Binary format**: Parse `.dods` for faster transfers
7. **Background sync**: Use Service Worker for true background downloads
8. **Cancellation**: Proper job cancellation with cleanup
9. **Export options**: Multiple output formats (JSON, NetCDF subset)

---

## Appendix: Example URLs

### Short Test URL
```
https://thredds.nci.org.au/thredds/dodsC/fx3/GBR4_H4p0_ABARRAr2_OBRAN2020_FG2Gv3_Dhnd.ncml.ascii?temp[81816:1:81839][40:1:40][39:1:39][285:1:285]
```

### Long Test Chunk 1 URL
```
https://thredds.nci.org.au/thredds/dodsC/fx3/GBR4_H4p0_ABARRAr2_OBRAN2020_FG2Gv3_Dhnd.ncml.ascii?temp[81816:1:82535][40:1:40][39:1:39][285:1:285]
```

### Dataset Metadata URL
```
https://thredds.nci.org.au/thredds/dodsC/fx3/GBR4_H4p0_ABARRAr2_OBRAN2020_FG2Gv3_Dhnd.ncml.html
```
