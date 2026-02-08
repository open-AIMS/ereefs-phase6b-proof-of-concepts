# eReefs Data Extraction Tool

A browser-based application for extracting point-based time series data from eReefs environmental models via OpenDAP. All processing happens client-side—no backend server required beyond NCI THREDDS.

**Developed:** February 2026 (3 days with AI assistance)  
**Status:** Working prototype, suitable for evaluation and further development

**Live Demo:** https://open-aims.github.io/ereefs-phase6b-proof-of-concepts/  
**Repository:** https://github.com/open-AIMS/ereefs-phase6b-proof-of-concepts

---

## Overview

This repository contains three sub-projects representing a progression from initial technical feasibility tests through to a fully functional prototype:

| Project | Purpose |
|---------|---------|
| `nci-thredds-cors-test/` | Initial test to verify browser-based JavaScript can make CORS requests to NCI THREDDS |
| `js-extract-tool-poc/` | Proof of concept demonstrating chunked downloads with IndexedDB persistence across browser/network outages |
| `js-extract-tool-prototype/` | Full working prototype with wizard UI, spatial interpolation, clustered requests, and CSV export |

The prototype demonstrates that a full-featured data extraction application can be achieved with no server-side services other than NCI THREDDS, and that typical user download requests complete in reasonable time.

---

## Quick Start

### Online (GitHub Pages)

Visit the live deployment at:
- **Landing page:** https://open-aims.github.io/ereefs-phase6b-proof-of-concepts/
- **Prototype:** https://open-aims.github.io/ereefs-phase6b-proof-of-concepts/js-extract-tool-prototype/
- **POC:** https://open-aims.github.io/ereefs-phase6b-proof-of-concepts/js-extract-tool-poc/
- **CORS Test:** https://open-aims.github.io/ereefs-phase6b-proof-of-concepts/nci-thredds-cors-test/

### Local Development

1. Start a local web server from the repository root:
   ```bash
   python -m http.server 8080
   ```

2. Open your browser to `http://localhost:8080`

3. Select a project from the landing page, or go directly to:
   - **Prototype:** `http://localhost:8080/js-extract-tool-prototype/`
   - **POC:** `http://localhost:8080/js-extract-tool-poc/`
   - **CORS Test:** `http://localhost:8080/nci-thredds-cors-test/`

**Requirements:**
- Python 3.x (for local server)
- Modern browser: Chrome 90+, Firefox 88+, Safari 14+, or Edge 90+
- Internet connection (for THREDDS and Leaflet CDN)

---

## Key Concepts (Prototype)

The prototype allows researchers to extract environmental data (temperature, salinity, currents, etc.) from eReefs models at their specific site locations. Here's how it works:

### Extraction Jobs

An **extraction job** is a user request defined by:
- **Sites** — Point locations (lat/lon) uploaded via CSV or added manually on a map
- **Variables** — Environmental variables like temperature, salinity, light
- **Depths** — Vertical levels (for 3D variables)
- **Time range** — Start and end dates
- **Model** — Which eReefs model to extract from (GBR1 1km or GBR4 4km)

Each job produces one CSV file containing all requested data.

### The 4-Step Wizard

1. **Sites** — Upload a CSV of locations or click on the map to add sites
2. **Variables** — Select the eReefs model and which variables to extract
3. **Options** — Choose depths, date range, interpolation method, and aggregation
4. **Review** — Validate sites against the model grid, see which will return data, and submit

### Chunking Strategy

Large requests are broken into **chunks** — smaller OpenDAP requests that can be individually retried if they fail. Progress is saved to IndexedDB after each chunk, allowing downloads to survive browser refreshes and network interruptions.

Chunks are optimized based on OpenDAP performance characteristics:
- Primary chunking axis is time (aligned to daily file boundaries)
- Nearby sites are clustered spatially to reduce request count
- All variables are requested together (they share backend files)

### Spatial Handling

Sites are classified based on where they fall in the model grid:
- **Inside** — Point is within a valid ("wet") model cell
- **Extrapolate** — Point is on land/excluded but within 5km of valid data (uses inverse distance weighting)
- **Outside** — Point is too far from any valid model data

Users can choose between **nearest neighbour** (faster, uses single cell) or **bilinear interpolation** (smoother, uses 4 cells).

### Storage and Recovery

All job data is stored in the browser's IndexedDB:
- Survives browser refresh and restart
- Downloads resume from the last completed chunk
- **Not permanent** — users must download their CSV within ~7 days before browser may clear storage

### Output

Data is exported as CSV in "long" (tidy) format with one observation per row. A separate JSON metadata file provides full provenance. Times are in Brisbane local time (UTC+10).

---

## Repository Structure

```
ereefs-phase6b-poc/
├── index.html                      # Landing page for all projects
├── README.md                       # This file
│
├── js-extract-tool-prototype/      # Full working prototype
│   ├── index.html                  # Application entry point
│   ├── config/
│   │   └── models.json             # Model definitions and variables
│   ├── css/                        # Stylesheets (no build step)
│   ├── js/
│   │   ├── app.js                  # Application bootstrap
│   │   ├── router.js               # Hash-based routing
│   │   ├── state.js                # Global state management
│   │   ├── components/             # UI components (wizard steps, etc.)
│   │   ├── services/               # Core services
│   │   │   ├── opendap.js          # OpenDAP request construction
│   │   │   ├── grid-lookup.js      # Spatial point classification
│   │   │   ├── chunk-manager.js    # Download chunking logic
│   │   │   ├── download-manager.js # Job queue and execution
│   │   │   ├── csv-generator.js    # Output file generation
│   │   │   └── config-loader.js    # Configuration loading
│   │   ├── storage/                # IndexedDB wrapper
│   │   ├── utils/                  # Geometry, formatting utilities
│   │   └── workers/                # Web Workers for aggregation
│   ├── assets/
│   │   ├── data/                   # GBR boundary GeoJSON
│   │   ├── images/                 # Logos, diagrams
│   │   └── videos/                 # Hero and explainer videos
│   ├── specs/                      # Specification documents (see below)
│   ├── history/                    # Development history and notes
│   └── test/                       # Manual test pages
│
├── js-extract-tool-poc/            # Proof of concept
│   ├── index.html
│   ├── app.js                      # Simple UI
│   ├── opendap.js                  # OpenDAP fetching
│   ├── storage.js                  # IndexedDB persistence
│   └── js-extract-tool-poc-spec.md # POC specification
│
├── nci-thredds-cors-test/          # CORS feasibility test
│   └── index.html                  # Single-page test
│
└── test-data/                      # Sample CSV files for testing
    ├── test-1-loc-davies.csv       # Single site (Davies Reef)
    ├── test-5-locs-extrap-to-in-grid.csv  # Mix of inside/extrapolate sites
    ├── test-sites-100.csv          # 100 sites for performance testing
    └── TS_AIMS_NESP_Torres_Strait_Features_V1b_with_GBR_Features.csv
                                    # Stress test: 9612 reef centroids
```

### Specification Documents

The prototype has detailed specifications in `js-extract-tool-prototype/specs/`:

| Document | Contents |
|----------|----------|
| [00-index.md](js-extract-tool-prototype/specs/00-index.md) | Specification index and navigation |
| [01-architecture-overview.md](js-extract-tool-prototype/specs/01-architecture-overview.md) | Purpose, principles, global structure, user flows |
| [02-ui-ux-specification.md](js-extract-tool-prototype/specs/02-ui-ux-specification.md) | Wizard steps, wireframes, UI interactions |
| [03-configuration-schema.md](js-extract-tool-prototype/specs/03-configuration-schema.md) | JSON configuration for models and variables |
| [04-data-processing.md](js-extract-tool-prototype/specs/04-data-processing.md) | OpenDAP requests, chunking, interpolation, aggregation |
| [05-storage-recovery.md](js-extract-tool-prototype/specs/05-storage-recovery.md) | IndexedDB schema, job lifecycle, error handling |
| [06-output-specification.md](js-extract-tool-prototype/specs/06-output-specification.md) | CSV and metadata file formats |
| [07-visual-assets.md](js-extract-tool-prototype/specs/07-visual-assets.md) | Branding, logos, videos, styling |
| [08-preprocessing-tools.md](js-extract-tool-prototype/specs/08-preprocessing-tools.md) | Scripts for generating configuration files |
| [09-implementation-plan.md](js-extract-tool-prototype/specs/09-implementation-plan.md) | Technical decisions and 7-stage implementation roadmap |
| [10-implementation-tracker.md](js-extract-tool-prototype/specs/10-implementation-tracker.md) | Historical implementation progress (archived) |
| [11-debug-tracker.md](js-extract-tool-prototype/specs/11-debug-tracker.md) | Current bug tracking |

Start with [01-architecture-overview.md](js-extract-tool-prototype/specs/01-architecture-overview.md) for a comprehensive introduction.

---

## Technology Stack

- **Pure JavaScript (ES6+ modules)** — No framework, no build step
- **CSS3 with custom properties** — No preprocessor required
- **Leaflet** (via CDN) — Interactive mapping
- **IndexedDB** — Client-side storage for job persistence
- **OpenDAP ASCII format** — Data requests to NCI THREDDS

The only external runtime dependency is **Leaflet** for maps. Everything else is vanilla JavaScript and CSS.

---

## Development Approach

This project was developed using **specification-driven development with AI assistance**, completed in approximately 3 days.

### Process

1. **Initial Design** — A hand-written specification was created for each application stage

2. **AI Review (Claude Opus 4.5)** — The specification was reviewed by Claude Opus 4.5, which asked clarifying questions. Answers were incorporated back into the specification, leading to additional questions and refinements over several rounds.

3. **Cross-Review (Gemini 3 Pro)** — The specification was also reviewed by Gemini 3 Pro to get diversity of perspective.

4. **Specification Split** — When the prototype specification grew to ~1500 lines, Claude Opus 4.5 was used to split it into 8 focused documents (specs 01-08) plus an index.

5. **Implementation Planning** — Claude Opus 4.5 generated an implementation plan (`09-implementation-plan.md`) breaking work into 7 stages, and an implementation tracker (`10-implementation-tracker.md`).

6. **Staged Implementation** — Implementation proceeded stage by stage using a mix of Claude Opus 4.5 (complex aspects) and Claude Sonnet 4 (routine coding). After each stage, manual testing was performed and 1-3 bugs were typically fixed.

7. **Specification Updates** — Design insights learned during implementation were incorporated back into the specification to keep it synchronized with the code.

8. **Debug Phase** — Once all stages were complete, the project shifted to a debug/refinement phase with a dedicated tracker (`11-debug-tracker.md`) and updated development instructions.

### Key Files for Understanding the Process

- [js-extract-tool-prototype-initial-spec.md](js-extract-tool-prototype/history/js-extract-tool-prototype-initial-spec.md) — Original single-document specification
- [copilot-instructions-implementation.md](js-extract-tool-prototype/history/copilot-instructions-implementation.md) — AI instructions used during implementation
- [copilot-instructions.md](.github/copilot-instructions.md) — Current AI instructions (debug-focused)

---

## Test Data

The `test-data/` folder contains CSV files for testing the prototype:

| File | Description |
|------|-------------|
| `test-1-loc-davies.csv` | Single site at Davies Reef |
| `test-2-loc-near-empty-mid-grid.csv` | Sites near grid edges |
| `test-5-locs-extrap-to-in-grid.csv` | Mix of inside/extrapolate/outside sites |
| `test-sites-100.csv` | 100 sites for performance testing |
| `TS_AIMS_NESP_Torres_Strait_Features_V1b_with_GBR_Features.csv` | **Stress test:** 9612 reef centroids from GBR and Torres Strait. Many are along shorelines (outside model) or on grid edges. Use to identify scaling issues. |

---

## Known Issues

### Variable Categorisation (Step 2)
Wind component variables (`wspeed_u`, `wspeed_v`) are displayed under the "Biogeochemical" heading rather than "Physical" or a more appropriate "Drivers" category. The cause is unknown and appears to be in the configuration or category mapping.

### Map Rendering After Download (Step 1)
When returning to Step 1 after completing a download, the map may not render correctly:
- The blue GBR4 model boundary polygon may not appear
- Map tiles may not fully load in some areas

This appears to be a Leaflet initialization issue when the wizard step is re-rendered.

### Generate Aggregation doesn't work correctly
- Triggering daily or monthly aggregation displays 'Calculating aggregation' that doesn't go away. A refresh is needed to see the outcome. It should disappear when complete. Actually it should display a progress bar in the download card since it might take a while (needs testing on a large dataset).
- Once a daily or monthly aggregation has been done the button for generating another aggregation is no longer visible. The Generate Aggregation drop down should allow both a daily and monthly aggregation to be generated.
- The generated aggregations are untested and likely to have bugs. 

### Spatial Indexing Performance
The specification mentions using the `kdbush` library for KD-tree spatial indexing, but the implementation uses a simpler array-based approach for maintainability. For grids with many cells, this may be slower than optimal. See `js/services/grid-lookup.js` for details.

---

## Contributing

For questions or to continue development, contact the eReefs team.

### Development Notes

- All testing is manual (refresh browser, check console)
- Use the Python HTTP server (no other dependencies needed)
- Read the specs before making significant changes
- Update specs when implementation diverges from design
- Track bugs in [11-debug-tracker.md](js-extract-tool-prototype/specs/11-debug-tracker.md)

---

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

Copyright (c) 2026 Australian Institute of Marine Science

---

## Acknowledgments

- **eReefs** models are produced by CSIRO and AIMS
- **NCI THREDDS** provides public OpenDAP access to model outputs
- Basemap tiles from **eAtlas**
- Development assisted by **Claude Opus 4.5**, **Claude Sonnet 4.5**, and **Gemini 3 Pro** in VSCode.
