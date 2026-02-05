# 01 - Architecture Overview

**Part of:** [eReefs Data Extraction Tool Specification](00-index.md)  
**Status:** Draft  
**Last Updated:** February 5, 2026

---

## 1. Purpose and Scope

This document defines the architectural foundation for a browser-based, single-page JavaScript application that allows users to extract point-based time series data directly from NCI THREDDS OPeNDAP services and compile the results locally into CSV files.

The application replaces an existing AWS-backed system. All data extraction, progress tracking, persistence, and file generation occurs in the user's browser. The application is anonymous, browser-scoped, and hosted as a static site (for example on GitHub Pages).

This specification focuses on UI structure, user flows, and visible states. Detailed networking, parsing, and storage logic follows proven mechanisms from the JavaScript PoC.

---

## 2. Design Principles

The UI should feel familiar to existing eReefs users, preserving the overall visual language and header navigation of the current website, while clearly communicating the constraints of browser-based processing and temporary storage.

### Key Principles

**Clarity**  
Users should always understand what is downloading, how far along it is, whether it has failed, and what action is required next.

**Transparency**  
The UI must clearly communicate:
- Browser-based processing limitations
- Temporary storage constraints
- Expected download times
- Data provenance and quality

**Resilience**  
The system must:
- Survive browser refresh
- Resume interrupted downloads
- Provide clear error recovery paths
- Preserve completed work

**User Responsibility**  
The UI must encourage users to download completed data promptly, as browser storage is temporary and fragile.

---

## 3. Global Application Structure

The application is a single-page application with three persistent UI regions:

### 3.1 Global Header

The header matches the existing eReefs site branding and navigation. This header is **consistent across all pages** of the application.

**Elements:**

* **Left side:**
  * eReefs logo
  * "eReefs Data Extraction Tool" text
* **Right side - Navigation links:**
  * Home
  * About
  * Research
  * Outputs
  * Contact

These links navigate away from the application to the existing eReefs website. The data extraction tool itself is considered part of "Outputs" conceptually, but lives as its own page.

**Styling:**
* Background: eReefs brand blue (`#003d5c`)
* Sticky header (remains visible on scroll)
* See [07-visual-assets.md](07-visual-assets.md) for detailed styling specifications

### 3.2 Primary Workspace

The central area where the main content is displayed. This typically contains:

* Landing page (on initial load)
* Extraction wizard (when creating a new job)
* Job details (when viewing a specific job)

### 3.3 Downloads Page

A dedicated page showing all extraction jobs, accessible via side navigation. See [Download Manager](#42-download-manager) for details.

**Implementation:**
* Dedicated page at `/downloads` (hash route: `#/downloads`)
* Accessible via persistent side navigation link
* Shows active download, pending jobs, and completed/failed jobs
* Users navigate away from wizard to check downloads, then return

**Navigation:**
* Side navigation includes: Home, New Extraction, Downloads
* "Downloads" link shows badge with active job count
* Clicking "Downloads" navigates to downloads page

---

## 4. Core User Concepts

### 4.1 Extraction Job

An extraction job represents a single logical request defined by:

* **Sites** - One or more point locations (latitude, longitude, name)
* **Variables** - Environmental variables (temperature, salinity, etc.)
* **Depths** - Vertical levels (for depth-dependent variables)
* **Time range and time step** - Start date, end date, temporal resolution
* **Model / data collection** - Which eReefs model to extract from
* **User-provided title** - Human-readable job name
* **System-generated metadata** - Creation time, status, progress

Each job produces exactly **one CSV file**.

#### Job States

Jobs may be in one of the following states:

| State | Description |
|-------|-------------|
| **Pending** | Submitted but not yet started (queued) |
| **Downloading** | Actively fetching data from OpenDAP |
| **Paused** | Implicitly paused (e.g., browser refresh, user navigation) |
| **Completed** | All data downloaded successfully |
| **Failed** | Error occurred, requires user action |
| **Cancelled** | User explicitly stopped the job |
| **Resuming** | After a browser restart partial downloads resume. This state last until the download of the first chunk|

### 4.2 Download Manager

The concept currently referred to as "My downloads" is presented as a **Download Manager** or **Data Requests** panel.

Alternative names considered:
* Download Manager ✓
* Data Requests
* Extraction Jobs

This panel reflects the contents of IndexedDB and acts as the user's workspace for all active and completed extraction jobs.

**Key Functions:**
* Display all jobs with status and progress
* Allow job control (cancel, retry, resume, remove)
* Provide download actions for completed jobs
* Show storage age warnings
* Display concurrency status (active/queued jobs)

See [02-ui-ux-specification.md](02-ui-ux-specification.md) for complete UI details.

---

## 5. Primary User Flow

The primary flow has two parallel concerns:

### 5.1 Creating a New Extraction Job

Users progress through a 4-step wizard:

1. **Sites** - Define point locations
2. **Variables** - Select model and variables
3. **Options** - Configure depth, time, aggregation
4. **Review** - Confirm and submit

See [02-ui-ux-specification.md](02-ui-ux-specification.md) for detailed wizard specifications.

### 5.2 Monitoring and Managing Existing Jobs

Users interact with the Download Manager to:

* Monitor active downloads
* View completed jobs
* Retry failed jobs
* Download CSV and metadata files
* Remove old jobs

These two flows operate independently but are visually and behaviorally linked.

---

## 6. Technology Stack

### 6.1 Client-Side Technologies

**Core:**
* HTML5
* CSS3 / SCSS
* JavaScript (ES6+)
* No framework required (vanilla JS acceptable)

**Storage:**
* IndexedDB for job persistence and chunk storage

**Networking:**
* Fetch API for OpenDAP requests
* OpenDAP ASCII response format

**Mapping:**
* Leaflet or similar for interactive map

**Optional:**
* Web Workers for aggregation computation
* Service Workers (future enhancement, out of scope initially)

### 6.2 Hosting

Static site hosting (e.g., GitHub Pages)

**Requirements:**
* HTTPS (required for IndexedDB)
* CORS headers correctly configured for OpenDAP access

### 6.3 Data Sources

**NCI THREDDS Server:**
* Base URL: `https://thredds.nci.org.au/thredds/dodsC/`
* Protocol: OpenDAP (ASCII response format)
* Authentication: None (public access)

**Configuration Files:**
* Bundled JSON files defining models, variables, grids
* See [03-configuration-schema.md](03-configuration-schema.md)

---

## 7. System Constraints

### 7.1 Browser Limitations

**Storage:**
* IndexedDB quota varies by browser (typically 50-100 MB+)
* Storage is not guaranteed persistent
* Users may clear data at any time
* Quota exceeded errors must be handled gracefully

**Concurrency:**
* Browser limits concurrent connections per domain (typically 6-8)
* Application enforces max 1 concurrent download to simplify implementation and avoid overwhelming THREDDS
* Additional jobs are queued and start automatically when the active job completes

**Performance:**
* Large aggregation computations may block UI
* Consider Web Workers for CPU-intensive tasks

**Memory:**
* Very large datasets (millions of rows) may cause memory pressure
* Chunk-based processing mitigates this

### 7.2 OpenDAP Service Constraints

**Performance:**
* ~10 second initial response time per request
* ~300 KB/s data streaming rate
* Switching time periods has significant cost (file-level backend)

**Reliability:**
* 5xx errors possible during high load
* 429 rate limiting may occur
* Network timeouts require retry logic

**CORS:**
* THREDDS must be configured for CORS
* If CORS not available, application cannot function

See [04-data-processing.md](04-data-processing.md) for request performance details and optimization strategies.

### 7.3 User Experience Constraints

**Download Time:**
* Large requests (many days, many sites) may take hours
* Users must keep browser tab open during download
* Progress feedback is critical

**Data Loss Risk:**
* Browser crash, tab closure, or system restart loses incomplete downloads. 
* Session recovery can resume from last completed chunk
* Users must download CSV promptly (within a week) after completion (to mitigate browser clearing IndexedDB and user loosing their data)

---

## 8. Security and Privacy

### 8.1 No User Authentication

The application is completely anonymous:
* No login or user accounts
* No server-side state
* No user tracking (except anonymous analytics, optional)

### 8.2 Data Privacy

**User Data:**
* Site locations and job parameters stored only in browser's IndexedDB
* No data transmitted to any server except OpenDAP source
* Users control data deletion

**Downloaded Data:**
* All model data is already public (CC BY 4.0 license)
* No sensitive or personal data involved

### 8.3 HTTPS Requirement

* Application must be served over HTTPS
* Required for IndexedDB access
* Ensures data integrity during OpenDAP requests

---

## 9. Accessibility

### 9.1 Initial Version

Basic accessibility:
* Semantic HTML
* Keyboard navigation
* ARIA labels for interactive elements
* Sufficient color contrast

### 9.2 Out of Scope (Initial Version)

* Screen reader optimization
* Full WCAG 2.1 AA compliance
* Mobile-optimized layout

These may be addressed in future versions.

---

## 10. Browser Support

### 10.1 Target Browsers

| Browser | Minimum Version |
|---------|-----------------|
| Chrome | 90+ |
| Firefox | 88+ |
| Safari | 14+ |
| Edge | 90+ |

### 10.2 Required Features

* ES6+ JavaScript
* Fetch API
* IndexedDB
* CSS Grid and Flexbox
* HTML5 form validation

---

## 11. Performance Targets

### 11.1 UI Responsiveness

* Initial page load: < 2 seconds
* Wizard step transitions: < 200ms
* Progress bar updates: Update each chunk download
* CSV generation from stored data: < 5 seconds for typical job

### 11.2 Download Performance

* Chunk download: 10-30 seconds target
* Time-to-first-chunk: < 15 seconds
* Progress feedback: Updated per chunk completion

See [04-data-processing.md](04-data-processing.md) for chunking strategy optimization.

---

## 12. Non-Goals (Initial Version)

The following are explicitly **out of scope** for the initial release:

### 12.1 User Accounts and Cloud Storage

* No login or authentication
* No cross-device persistence
* No server-side job storage

### 12.2 Advanced Features

* Background downloads using service workers
* Offline mode
* Real-time model data (only historical data)
* Area-based extraction (only point locations)

**Note:** Web Workers ARE used for aggregation computation to keep the UI responsive. Service Workers for background downloads remain out of scope.

### 12.3 Mobile Optimization

* Desktop-first design
* Mobile experience may be suboptimal
* Tablet support not guaranteed

### 12.4 Advanced Accessibility

* Beyond basic keyboard navigation
* Screen reader optimization
* WCAG 2.1 AA full compliance

### 12.5 Data Visualization

* No built-in charting or plotting
* Users expected to use external tools (R, Python, Excel)

---

## 13. Future Enhancements (Potential)

Ideas for future versions:

* **Service workers** for background downloads
* **Web Workers** for aggregation computation
* **Pre-aggregated datasets** for faster download
* **Area-based extraction** (polygons, transects)
* **Mobile-optimized interface**
* **Advanced plotting** (time series charts)
* **Data preview** before full download
* **User accounts** (optional, for cross-device persistence)
* **Email notifications** when long downloads complete

---

## 14. Related Documents

* **[02-ui-ux-specification.md](02-ui-ux-specification.md)** - Complete UI specifications
* **[03-configuration-schema.md](03-configuration-schema.md)** - Model and variable configuration
* **[04-data-processing.md](04-data-processing.md)** - Data extraction and transformation
* **[05-storage-recovery.md](05-storage-recovery.md)** - Persistence and error handling
* **[06-output-specification.md](06-output-specification.md)** - CSV and metadata formats
* **[07-visual-assets.md](07-visual-assets.md)** - Branding and assets

---

**Next:** Read [02-ui-ux-specification.md](02-ui-ux-specification.md) for detailed UI specifications.
