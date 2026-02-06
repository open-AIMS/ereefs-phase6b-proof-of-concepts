# 05 - Storage and Recovery

**Part of:** [eReefs Data Extraction Tool Specification](00-index.md)  
**Status:** Draft  
**Last Updated:** February 5, 2026

---

## Table of Contents

1. [Storage Management](#1-storage-management)
2. [Persistence Model](#2-persistence-model)
3. [IndexedDB Schema](#3-indexeddb-schema)
4. [Error Handling and Recovery](#4-error-handling-and-recovery)
5. [Session Recovery](#5-session-recovery)
6. [Job Lifecycle States](#6-job-lifecycle-states)

---

## 1. Storage Management

### 1.1 Persistence Model

All job data is stored in IndexedDB, which is:

* **Browser-scoped** - Not shared across devices
* **Persistent across sessions** - Survives browser restart
* **Not reliable long-term** - Browser updates, clearing data, or storage pressure can delete it

### 1.2 Storage Freshness Indicators

Completed jobs display a visual age indicator to encourage timely download:

| Age | Visual Indicator | Badge Color | Message |
|-----|------------------|-------------|---------|
| < 3 days | Green badge | 🟢 | (none) |
| 3-7 days | Orange badge | 🟠 | "Download soon" |
| > 7 days | Red badge | 🔴 | "⚠ At risk - download now" |

**Calculation:**

```javascript
const ageInDays = (Date.now() - job.completedTimestamp) / (1000 * 60 * 60 * 24);

if (ageInDays < 3) {
  indicator = 'green';
} else if (ageInDays < 7) {
  indicator = 'orange';
  message = 'Download soon';
} else {
  indicator = 'red';
  message = '⚠ At risk - download now';
}
```

### 1.3 Estimated Download Time

#### Before Submission (Step 4)

The UI displays estimated download time based on:

* Number of days in time range
* Number of spatial clusters (from clustering algorithm)
* Assumed seconds per chunk (configurable, default ~15s)

**Calculation:**

```javascript
const timeChunks = Math.ceil(totalDays / daysPerChunk);
const totalChunks = timeChunks * spatialClusters;
const estimatedSeconds = totalChunks * secondsPerChunk;
const estimatedMinutes = Math.ceil(estimatedSeconds / 60);
```

**Warning Thresholds:**

| Estimated Time | Warning Level | Message |
|----------------|---------------|---------|
| < 5 minutes | None | "Estimated download time: ~X minutes" |
| 5-30 minutes | Info | ℹ "This may take a while. Please keep your browser tab open." |
| 30+ minutes | Warning | ⚠ "This will take a long time. Consider breaking into smaller date ranges." |

#### During Download

The UI displays time remaining estimate:

* Calculated from moving average of last 10 chunk download times
* Format: "Estimated time remaining: X minutes"

**Calculation:**

```javascript
// Track chunk completion times
const recentChunks = []; // [{index, durationMs}, ...]

function updateProgress(chunkIndex, durationMs) {
  recentChunks.push({index: chunkIndex, durationMs});
  
  // Keep only last 10 chunks
  if (recentChunks.length > 10) {
    recentChunks.shift();
  }
  
  // Calculate moving average
  const avgDurationMs = recentChunks.reduce((sum, c) => sum + c.durationMs, 0) 
                        / recentChunks.length;
  
  const remainingChunks = totalChunks - chunkIndex;
  const remainingMs = remainingChunks * avgDurationMs;
  const remainingMinutes = Math.ceil(remainingMs / (1000 * 60));
  
  return `~${remainingMinutes} minutes remaining`;
}
```

### 1.4 Storage Limits

The UI does not enforce a maximum job size. Instead:

* Users are shown estimated download time to self-regulate
* Natural download speed limits (hours for large requests) prevent excessive storage use
* Typical upper bound: ~1 million rows (~50-100 MB stored)
* If IndexedDB quota is exceeded, a clear error is shown with guidance to remove old jobs

**Quota Exceeded Error:**

```
⚠ Storage quota exceeded

Your browser's storage is full. Please download and remove old extraction jobs to free up space.

[View Downloads]
```

### 1.5 Job Cleanup

Completed jobs remain in storage until explicitly removed by the user.

**UI Actions:**

* Prominently displays "Remove" action for completed jobs
* Shows storage age indicators (see §1.2)
* May show total storage used if feasible

**Storage Size Display (Optional):**

```javascript
// Estimate storage usage
async function estimateStorageUsage(db) {
  const jobs = await db.jobs.toArray();
  const chunks = await db.chunks.toArray();
  
  let totalBytes = 0;
  for (const chunk of chunks) {
    totalBytes += JSON.stringify(chunk.data).length;
  }
  
  return Math.ceil(totalBytes / (1024 * 1024)); // MB
}
```

Display: "Storage used: ~X MB"

---

## 2. Persistence Model

### 2.1 IndexedDB vs. localStorage

**Why IndexedDB:**

* Supports large datasets (typically 50+ MB)
* Structured storage with indexes
* Asynchronous API (non-blocking)
* Supports binary data (future optimization)

**Not localStorage:**

* 5-10 MB limit (too small)
* Synchronous API (blocks UI)
* String-only storage

### 2.2 Browser Compatibility

All target browsers support IndexedDB:

* Chrome 90+ ✓
* Firefox 88+ ✓
* Safari 14+ ✓
* Edge 90+ ✓

### 2.3 Data Durability

**Important User Warnings:**

* Storage is temporary
* Browser updates may clear data
* Incognito/private mode does not persist
* Clearing browser data deletes jobs

**UI Messaging:**

Step 4 (Review) displays:

ℹ **Important:**
* Downloads run in your browser. Storage is temporary.
* Please download completed files promptly.
* Keep this browser tab open during download.

---

## 3. IndexedDB Schema

### 3.1 Database Name

`ereefsExtractor`

### 3.2 Object Stores

#### Store 1: `jobs`

Stores job metadata and configuration.

**Key:** `jobId` (auto-generated UUID)

**Indexes:**
* `status` - For filtering by job state
* `createdTimestamp` - For sorting by creation date

**Schema:**

```javascript
{
  jobId: "uuid-v4-string",
  
  // User-provided
  title: "GBR1 Temperature Jan 2020",
  
  // Configuration
  modelId: "gbr1_hydro_v2",
  variables: ["temp", "salt"],
  depths: [-9.0, -13.0],
  sites: [
    {name: "Site 1", lat: -18.15, lon: 147.48, i: 450, j: 320},
    {name: "Site 2", lat: -19.16, lon: 146.89, i: 455, j: 325}
  ],
  startDate: "2020-01-01",
  endDate: "2020-01-11",
  temporalResolution: "hourly",
  aggregationStats: ["mean", "max"],
  interpolation: "nearest",
  
  // Chunking info
  spatialClusters: [
    {clusterIndex: 0, sites: [0, 1], bbox: {iMin: 450, iMax: 455, jMin: 320, jMax: 325}}
  ],
  totalChunks: 18,
  
  // State
  status: "downloading", // pending, downloading, completed, failed, cancelled
  createdTimestamp: 1704422400000,
  startedTimestamp: 1704422405000,
  completedTimestamp: null,
  
  // Progress
  completedChunks: [0, 1, 2, 3],
  failedChunks: [],
  currentChunk: 4,
  
  // Error info (if failed)
  error: {
    message: "HTTP 503 from THREDDS server",
    chunkIndex: 4,
    details: "..."
  },
  
  // Available outputs (populated as aggregations complete)
  availableOutputs: {
    hourly: true,      // Always true when completed
    daily: false,      // True after daily aggregation computed
    monthly: false     // True after monthly aggregation computed
  },
  
  // Aggregation progress (if aggregation in progress)
  aggregationProgress: {
    period: "daily",
    percent: 45,
    status: "computing" // "computing", "complete", "failed"
  }
}
```

#### Store 2: `chunks`

Stores downloaded data chunks.

**Key:** `chunkId` (auto-generated)

**Indexes:**
* `jobId` - For retrieving all chunks for a job
* `chunkIndex` - For ordered retrieval

**Schema:**

```javascript
{
  chunkId: "auto-increment-id",
  jobId: "uuid-v4-string",
  chunkIndex: 4,
  
  // Chunk definition
  timeStart: "2020-01-05T00:00:00",
  timeEnd: "2020-01-09T23:00:00",
  spatialClusterIndex: 0,
  
  // Raw data
  data: {
    // Nested structure:
    // variable -> depth -> site -> [time series values]
    temp: {
      "-9.0": {
        "Site 1": [25.43, 25.40, 25.38, ...],
        "Site 2": [25.56, 25.54, 25.51, ...]
      },
      "-13.0": {
        "Site 1": [24.12, 24.09, 24.07, ...],
        "Site 2": [24.23, 24.21, 24.19, ...]
      }
    },
    salt: {
      // ... similar structure
    }
  },
  
  // Timestamps for each value
  timestamps: ["2020-01-05T00:00:00", "2020-01-05T01:00:00", ...],
  
  downloadedTimestamp: 1704422500000,
  durationMs: 12345
}
```

#### Store 3: `aggregations`

Stores computed aggregation results (daily/monthly statistics).

**Implementation Note:** This store is created during Stage 3 alongside jobs and chunks stores.

**Key:** `aggregationId` (auto-generated)

**Indexes:**
* `jobId` - For retrieving aggregations for a job
* `jobId_period` - Unique index for job + period combination

**Schema:**

```javascript
{
  aggregationId: "auto-increment-id",
  jobId: "uuid-v4-string",
  period: "daily", // "daily" or "monthly"
  statistics: ["mean", "min", "max"], // User-selected stats
  
  // Computed data
  data: {
    // Nested structure:
    // variable -> depth -> site -> [{period, stats}]
    temp: {
      "-9.0": {
        "Site 1": [
          {
            startDateTime: "2020-01-01T10:00:00+10:00",
            endDateTime: "2020-01-02T09:00:00+10:00",
            mean: 25.42,
            min: 24.89,
            max: 26.01
          },
          // ... more periods
        ]
      }
    }
  },
  
  computedTimestamp: 1704430000000,
  computeDurationMs: 5432
}
```

**Aggregation Workflow:**

1. User completes download (all chunks stored)
2. User clicks "Generate Daily" or "Generate Monthly" button
3. Web Worker reads chunks from IndexedDB
4. Aggregation computed with progress reporting
5. Result stored in `aggregations` store
6. Download buttons for aggregated CSV become available

**Note:** Raw hourly data (in `chunks` store) is preserved after aggregation to support multiple output resolutions.

### 3.4 Database Initialization

Use the native `IndexedDB` API (no external libraries like Dexie.js to minimize dependencies).

**Schema Versioning:**
The database must include a strictly incrementing integer version number.

**Migration Strategy:**
Since downloaded data is temporary, detailed schema migration is not required.
1. On open, check current DB version.
2. If version matches `CURRENT_VERSION`: Open normally.
3. If version differs (or DB missing): **Delete and recreate** the entire database.

**Pseudo-code:**

```javascript
const DB_NAME = 'ereefsExtractor';
const DB_VERSION = 1;

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      
      // Minimal migration: if upgrading, existing stores are wiped/recreated
      if (db.objectStoreNames.contains('jobs')) {
        db.deleteObjectStore('jobs');
      }
      if (db.objectStoreNames.contains('chunks')) {
        db.deleteObjectStore('chunks');
      }

      // Create Stores
      const jobsStore = db.createObjectStore('jobs', { keyPath: 'jobId' });
      jobsStore.createIndex('status', 'status', { unique: false });
      jobsStore.createIndex('createdTimestamp', 'createdTimestamp', { unique: false });

      const chunksStore = db.createObjectStore('chunks', { keyPath: 'chunkId', autoIncrement: true });
      chunksStore.createIndex('jobId', 'jobId', { unique: false });
      chunksStore.createIndex('chunkIndex', 'chunkIndex', { unique: false });
    };

    request.onsuccess = (event) => {
      resolve(event.target.result);
    };

    request.onerror = (event) => {
      reject(`Database error: ${event.target.error}`);
    };
  });
}
```

---

## 4. Error Handling and Recovery

### 4.1 Retry Logic

Based on the proven PoC approach:

**Retry Parameters:**

* **Max retries per chunk:** 3
* **Initial delay:** 1000 ms
* **Backoff multiplier:** 2
* **Max delay:** 8000 ms
* **Retry sequence:** 1s → 2s → 4s → fail

**Implementation:**

```javascript
async function downloadChunkWithRetry(chunk, maxRetries = 3) {
  let attempt = 0;
  let delay = 1000;
  
  while (attempt < maxRetries) {
    try {
      const data = await downloadChunk(chunk);
      return data;
    } catch (error) {
      attempt++;
      
      if (!isRetryable(error) || attempt >= maxRetries) {
        throw error;
      }
      
      console.warn(`Chunk ${chunk.index} failed, retrying in ${delay}ms (attempt ${attempt})`);
      await sleep(delay);
      
      delay = Math.min(delay * 2, 8000);
    }
  }
}
```

### 4.2 Retryable Errors

| Error Type | HTTP Status | Action |
|------------|-------------|--------|
| Network error | (none) | Retry with backoff |
| Server error | 500, 502, 503, 504 | Retry with backoff |
| Rate limit | 429 | Retry with longer backoff (double) |
| Timeout | (none) | Retry with backoff |

### 4.3 Non-Retryable Errors

| Error Type | HTTP Status | Action |
|------------|-------------|--------|
| Client error | 400, 401, 403, 404 | Fail immediately |
| Parse error | (none) | Fail immediately |
| Invalid configuration | (none) | Fail immediately |

### 4.4 Error Classification

```javascript
function isRetryable(error) {
  // Network errors
  if (error.name === 'NetworkError' || error.message.includes('fetch failed')) {
    return true;
  }
  
  // HTTP status codes
  if (error.status) {
    // 5xx errors are retryable
    if (error.status >= 500 && error.status < 600) {
      return true;
    }
    
    // 429 (rate limit) is retryable
    if (error.status === 429) {
      return true;
    }
    
    // 4xx errors are not retryable (except 429)
    if (error.status >= 400 && error.status < 500) {
      return false;
    }
  }
  
  // Timeouts are retryable
  if (error.name === 'TimeoutError') {
    return true;
  }
  
  // Parse errors are not retryable
  if (error.name === 'ParseError') {
    return false;
  }
  
  // Default: retry
  return true;
}
```

### 4.5 Chunk-Level Recovery

If a chunk fails after all retries:

1. Job status changes to `"failed"`
2. Error details stored in job record:
   ```javascript
   job.error = {
     message: "HTTP 503 from THREDDS server",
     chunkIndex: 4,
     timestamp: Date.now(),
     details: error.stack
   };
   ```
3. Successfully downloaded chunks are preserved
4. User can "Retry" to resume from the failed chunk

**Retry Action:**

1. User clicks "Retry" button
2. Job status changes to `"downloading"`
3. Download resumes from `job.error.chunkIndex`
4. Error info cleared on successful completion

### 4.6 Timeout Handling

**Timeout Configuration:**

* Individual request timeout: **60 seconds**
* Chunk download timeout: **120 seconds** (includes retries)

**Implementation:**

```javascript
async function downloadChunkWithTimeout(chunk, timeoutMs = 60000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  
  try {
    const response = await fetch(chunk.url, {
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    return await response.text();
    
  } catch (error) {
    clearTimeout(timeoutId);
    
    if (error.name === 'AbortError') {
      throw new TimeoutError(`Request timed out after ${timeoutMs}ms`);
    }
    
    throw error;
  }
}
```

### 4.7 Stuck Job Detection

If a job is stuck in "Resuming" state for more than 30 seconds:

1. Show error message: "Job appears stuck. Please try manually retrying."
2. Change status to "Failed"
3. Allow manual retry action

**Implementation:**

```javascript
// On page load
for (const job of inProgressJobs) {
  if (job.status === 'downloading') {
    job.status = 'resuming';
    await db.jobs.put(job);
    
    setTimeout(() => {
      checkIfStuck(job.jobId);
    }, 30000);
  }
}

async function checkIfStuck(jobId) {
  const job = await db.jobs.get(jobId);
  
  if (job.status === 'resuming') {
    job.status = 'failed';
    job.error = {
      message: 'Job appears stuck. Please try manually retrying.',
      timestamp: Date.now()
    };
    await db.jobs.put(job);
    
    // Notify UI
    showNotification('Job appears stuck', 'error');
  }
}
```

---

## 5. Session Recovery

### 5.1 On Page Load

When the application loads:

1. IndexedDB is scanned for existing jobs
2. Download Manager populated immediately
3. In-progress jobs automatically resume (unless explicitly cancelled)

**Implementation:**

```javascript
async function initializeApp() {
  // Open database
  await db.open();
  
  // Load all jobs
  const jobs = await db.jobs.orderBy('createdTimestamp').reverse().toArray();
  
  // Populate Download Manager
  renderDownloadManager(jobs);
  
  // Resume in-progress jobs
  const inProgressJobs = jobs.filter(j => 
    j.status === 'downloading' || j.status === 'pending'
  );
  
  for (const job of inProgressJobs) {
    resumeJob(job);
  }
}
```

### 5.2 Resume Logic

**Algorithm:**

1. Retrieve job from IndexedDB
2. Determine last completed chunk index
3. Resume downloading from next chunk
4. Update status briefly to "Resuming"
5. Change to "Downloading" once first chunk completes

**Implementation:**

```javascript
async function resumeJob(job) {
  console.log(`Resuming job: ${job.title}`);
  
  // Update status
  job.status = 'resuming';
  await db.jobs.put(job);
  
  // Find next chunk to download
  const nextChunkIndex = Math.max(...job.completedChunks, -1) + 1;
  
  if (nextChunkIndex >= job.totalChunks) {
    // All chunks complete
    job.status = 'completed';
    job.completedTimestamp = Date.now();
    await db.jobs.put(job);
    return;
  }
  
  // Resume download
  job.currentChunk = nextChunkIndex;
  job.status = 'downloading';
  await db.jobs.put(job);
  
  downloadJob(job);
}
```

### 5.3 Handling Browser Refresh

**Scenario:** User refreshes page during active download.

**Behavior:**

1. Download stops (fetch request aborted)
2. Completed chunks remain in IndexedDB
3. On page reload, job status is "downloading"
4. Resume logic kicks in automatically
5. Download continues from last completed chunk

**User Experience:**

* Brief interruption (< 5 seconds)
* No data loss
* Progress bar shows correct percentage
* Estimated time remaining recalculates

---

## 6. Job Lifecycle States

### 6.1 State Diagram

```
               [Submit]
                  |
                  v
              PENDING ──────────────> CANCELLED
                  |                       ^
            [Start Download]              |
                  |                       |
                  v                       |
             DOWNLOADING ────[Cancel]─────┘
                  |                       ^
                  |                       |
                  +────[Browser Refresh]──┘
                  |          (resume)
                  |
            [All chunks complete]
                  |
                  v
              COMPLETED <──────────────+
                  |                       |
        [Generate Aggregation]      [Aggregation done]
                  |                       |
                  v                       |
             AGGREGATING ───────────────+
                  |
          [Aggregation fails]
                  |
                  v
              COMPLETED (with error message)
                  |
              [Remove]
                  |
                  v
              [Deleted]
                  
             DOWNLOADING
                  |
            [Chunk fails × 3]
                  |
                  v
               FAILED ───────[Retry]────> DOWNLOADING
                  |
              [Remove]
                  |
                  v
              [Deleted]
```

**Note:** AGGREGATING is a sub-state of COMPLETED. The job remains completed; aggregation runs in background via Web Worker.

### 6.2 State Definitions

| State | Description | User Actions | Next States |
|-------|-------------|--------------|-------------|
| **PENDING** | Job submitted, waiting to start | Cancel | DOWNLOADING, CANCELLED |
| **DOWNLOADING** | Actively fetching chunks | Cancel | COMPLETED, FAILED, CANCELLED |
| **COMPLETED** | All chunks downloaded | Download CSV, Generate Aggregation, Remove | AGGREGATING, [Deleted] |
| **AGGREGATING** | Computing daily/monthly statistics | (Wait) | COMPLETED |
| **FAILED** | Error occurred, requires intervention | Retry, Remove | DOWNLOADING, [Deleted] |
| **CANCELLED** | User stopped job | Resume, Remove | DOWNLOADING, [Deleted] |

### 6.3 State Transitions

#### Submit → PENDING

* Job created in IndexedDB
* Status: `"pending"`
* Added to download queue

#### PENDING → DOWNLOADING

* Download slot available
* Status: `"downloading"`
* `startedTimestamp` set
* First chunk request initiated

#### DOWNLOADING → COMPLETED

* All chunks successfully downloaded
* Status: `"completed"`
* `completedTimestamp` set
* User notified

#### DOWNLOADING → FAILED

* Chunk fails after max retries
* Status: `"failed"`
* Error details stored
* User notified

#### DOWNLOADING → CANCELLED

* User clicks "Cancel"
* Status: `"cancelled"`
* Current fetch aborted
* Completed chunks preserved

#### FAILED → DOWNLOADING

* User clicks "Retry"
* Status: `"downloading"`
* Error info cleared
* Resume from failed chunk

#### CANCELLED → DOWNLOADING

* User clicks "Resume"
* Status: `"downloading"`
* Resume from last completed chunk

#### COMPLETED → AGGREGATING

* User clicks "Generate Daily" or "Generate Monthly"
* `aggregationProgress` set with period and 0%
* Web Worker started for computation
* Progress updates sent via postMessage

#### AGGREGATING → COMPLETED

* Aggregation computation finishes
* Result stored in `aggregations` store
* `availableOutputs.daily` or `.monthly` set to true
* `aggregationProgress` cleared
* User notified that new download option is available

#### COMPLETED → [Deleted]

* User clicks "Remove"
* Job and all chunks deleted from IndexedDB

---

## Related Documents

* **[01-architecture-overview.md](01-architecture-overview.md)** - System constraints
* **[02-ui-ux-specification.md](02-ui-ux-specification.md)** - Download Manager UI
* **[04-data-processing.md](04-data-processing.md)** - Chunk structure
* **[06-output-specification.md](06-output-specification.md)** - CSV generation from stored chunks

---

**Next:** See [06-output-specification.md](06-output-specification.md) for data export formats.
