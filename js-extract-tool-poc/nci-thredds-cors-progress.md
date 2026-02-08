# NCI THREDDS Point Extraction Tool - Notes and Development Specification

## Purpose

Build a browser-based point extraction tool for the NCI THREDDS data services that lets users specify:

- one or more locations (lat/lon)
- a time frame
- a model selection (starting with GBR1 2.0 aggregation)
- one or more variables

The tool returns a CSV file containing extracted time series (and optionally depth series) for each requested point and variable.

A core design goal is to use as few infrastructure resources as possible. The preferred approach is a static JavaScript/HTML application that can be hosted on GitHub Pages.

Primary dataset endpoint under test:
- OPeNDAP: https://thredds.nci.org.au/thredds/dodsC/fx3/model_data/gbr1_2.0.ncml


## Where we are up to

We tested whether a browser application can directly access the NCI THREDDS OPeNDAP service.

1) A first test in the JavaScript console failed with an error about "Content Security Policy directive connect-src ...". This was determined to be caused by running the test in a page context with a restrictive CSP (likely a chrome:// or similarly locked down page), not by NCI.

2) We then created and served a simple `test.html` locally via `http://localhost:8000/` and made a `fetch()` request to a small `.ascii` OPeNDAP slice of the dataset.

This worked. The response included a DAP2-style ASCII payload:

- It returned the dataset structure for the requested variables and a small amount of data:
  - `time[time=1]`
  - `eta[time=1][j=1][i=1]`
  - and a sample value (`eta` approx -0.97)

This indicates that direct browser access to the endpoint is possible from a normal web page context, at least for small requests.


## What we have learnt so far

### 1) Browser-side access is feasible (at least for small requests)

A normal page served from `http://localhost` could fetch data directly from `https://thredds.nci.org.au` using `fetch()` and read the response.

This is a strong indicator that a static front end hosted on GitHub Pages can also access the endpoint, but it still needs to be verified in that hosting context.

### 2) The earlier failure was CSP, not CORS

The initial console-based test was blocked by the page’s CSP policy (`connect-src ... 'self'`). This is separate from CORS. It means:

- Testing must be performed from a normal web page (localhost or GitHub Pages), not from restricted contexts.
- When deployed, the app must not ship with a CSP that blocks cross-origin network calls (if a CSP is used at all, `connect-src` must allow `https://thredds.nci.org.au`).

### 3) DAP2 access via THREDDS works using OPeNDAP-style constraint expressions

The successful request used a DAP2 `.ascii` response and a constraint expression that slices time and spatial indices. This supports a design based on index-based subsetting.

### 4) Long-running requests are a major risk

The intended use includes requests that can take hours in some cases, while THREDDS endpoints may time out and browsers are not reliable for long-lived single HTTP requests.

Therefore, a browser-only design must avoid any single request that runs for a long time. The extraction must be designed around small, chunked requests that complete quickly and can be retried.

### 5) The application must be resumable

If a job may take a long time overall, the browser app must cope with:

- tab refresh / close
- temporary network dropouts
- laptop sleep

Progress needs to be persisted (IndexedDB recommended) so jobs can resume without starting from scratch.


## Assumptions and design constraints

- Minimal infrastructure: static hosting preferred (GitHub Pages).
- Data access: direct OPeNDAP calls from the browser, if allowed.
- Output: CSV generated client-side and downloaded by the user.
- Processing: request chunking is required.
- Spatial mapping: users provide lat/lon, but OPeNDAP uses index slicing, so the app must map lat/lon to dataset indices (i, j) and possibly (k for depth).

Important unknown: the best practical method to map lat/lon to grid indices without downloading enormous coordinate arrays from the dataset. This likely requires an offline precomputed index or a lightweight lookup approach.


## What needs to be tested next

### A) Confirm it works from GitHub Pages

Objective: confirm the same request that worked on localhost also works when the app is served from a GitHub Pages origin (https://<user>.github.io/<repo>/).

Test steps:
1. Publish a minimal page on GitHub Pages that runs the same `fetch()` request to the `.ascii` endpoint.
2. Verify in the browser Network tab that:
   - the request is not blocked by the page CSP
   - the response is readable by JavaScript (no CORS error)
3. If it fails:
   - capture console error and response headers
   - determine whether it is a CORS failure or something else

Deliverable:
- A `cors_test.html` page in the repo, deployable via GitHub Pages.

### B) Identify reliable request chunk sizes (timeout boundary)

Objective: find a safe request size for this server that finishes quickly and reliably.

Plan:
- Fix a single grid cell index (i, j) and one variable.
- Increase the number of time steps in the request (for example 1, 10, 100, 500, 1000 ...).
- Measure request time and success/failure.

Deliverables:
- A simple benchmark page or script that logs:
  - time steps requested
  - response size
  - elapsed time
  - HTTP status / errors

Outcome:
- Choose a default time-chunk size that stays well under failure thresholds.

### C) Determine index mapping approach (lat/lon -> i/j)

Objective: decide how points provided by users are translated into dataset indices.

Options to investigate:
1. Offline precomputed spatial index:
   - build a lookup table / KD-tree of grid cell centroids
   - bundle index file into the static site
2. Use an external published grid representation (if available) and convert to an efficient browser format
3. If THREDDS offers an alternative service (such as NCSS point extraction) for this dataset, prefer that
   - verify whether NCSS endpoints exist and can return CSV directly

Deliverable:
- A documented approach with:
  - input (lat/lon)
  - output (i/j)
  - accuracy expectations
  - performance and file size implications

### D) Confirm metadata discovery strategy (variable list, time units, dimensions)

Objective: programmatically discover:
- variable names and shapes (2D vs 3D)
- time units and reference epoch
- coordinate variables needed

Possible endpoints to test:
- `.dds` for structure
- `.das` for attributes
- `.html` dataset page for human inspection (not for programmatic use)

Deliverable:
- A JS module that retrieves and parses enough metadata to drive the UI.

### E) Validate CSV generation and memory strategy

Objective: ensure the app can generate CSV without exhausting memory for large jobs.

Key tests:
- streaming / incremental CSV creation
- writing progress to IndexedDB during processing
- allowing cancellation and resumption

Deliverable:
- A prototype that processes multiple chunks and produces a downloadable CSV.


## Proposed repo structure (initial)

- `README.md` - project overview and setup
- `docs/spec.md` - this document
- `public/` or root:
  - `index.html`
  - `app.js`
  - `worker.js` (Web Worker for long processing)
  - `cors_test.html` (minimal fetch test page)
- `src/` (optional if using a build system):
  - `opendap/` parsing utilities (if needed)
  - `metadata/`
  - `indexing/` lat/lon -> i/j lookup
  - `csv/`
- `data/` (optional):
  - precomputed index assets (if small enough for GitHub Pages)


## Minimal functional prototype definition

The first milestone is a working end-to-end extraction for a small request:

Inputs:
- one lat/lon
- a short time range (small number of timesteps)
- one variable (for example `eta`)

Processing:
- map lat/lon -> i/j using a temporary hardcoded i/j (for prototype only) OR a basic lookup method
- fetch time chunks via OPeNDAP `.ascii` or `.dods`
- assemble results

Output:
- a CSV file download with:
  - timestamp
  - variable values
  - location identifier


## Notes and risks

- Even if GitHub Pages can access the service, long jobs need careful chunking and persistence.
- `.ascii` is easy to test but may be too slow and large for production-scale use. Binary `.dods` plus a DAP2 parser may be required for performance.
- Concurrency must be limited to avoid stressing the service or triggering throttling.
- A browser-only approach avoids server infrastructure but pushes reliability work into the client (resume, retry, storage).
