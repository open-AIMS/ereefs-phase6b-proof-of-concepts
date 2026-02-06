# eReefs Browser Data Extraction Tool - Specification Index

**Version:** 1.0 (Revised)
**Last Updated:** February 5, 2026
**Status:** Draft design, underrefinement

---

## Overview

This is the central navigation hub for the eReefs Data Extraction Tool specification. The specification has been modularized into focused documents to improve maintainability and reduce cognitive load during development.

---

## Quick Start Guide

### Current Phase: Debugging & Refinement

**Implementation is complete.** All developers should start with:
1. **[01-architecture-overview.md](01-architecture-overview.md)** - Understand system architecture
2. **[11-debug-tracker.md](11-debug-tracker.md)** - See active bugs and issues
3. **Relevant spec documents** as needed for bug investigation

### For All Developers
Start with **[01-architecture-overview.md](01-architecture-overview.md)** to understand the system's purpose, principles, and overall structure.

### By Role or Task

| Task | Required Reading |
|------|------------------|
| **Building UI components** | 01 → 02 → 07 |
| **Implementing landing page** | 01 → 02 → 07 |
| **Data fetching & OpenDAP** | 01 → 03 → 04 |
| **Configuration setup** | 01 → 03 → 08 |
| **Storage & persistence** | 01 → 05 |
| **CSV generation & export** | 01 → 06 |
| **Error handling & recovery** | 01 → 05 |
| **Spatial interpolation** | 01 → 04 |
| **Extrapolation (nearshore)** | 02 → 04 → 06 |
| **Grid lookup (THREDDS)** | 03 → 04 |
| **Temporal aggregation** | 01 → 04 → 06 |
| **Preprocessing & setup** | 08 |
| **Grid tile generation** | 03 → 08 |
| **Starting implementation** | 01 → 09 → 10 |
| **Tracking progress** | 10 |

---

## Specification Documents

### [01-architecture-overview.md](01-architecture-overview.md)
**Foundation & Principles**

Core concepts, design principles, application structure, user flows, and technology constraints.

**Read this first.** Provides context for all other documents.

**Key Topics:**
- Purpose and scope
- Design principles
- Global application structure
- Core user concepts (extraction jobs, download manager)
- Primary user flow
- Non-goals and constraints

---

### [02-ui-ux-specification.md](02-ui-ux-specification.md)
**Interface & Interactions**

Complete UI specifications including wireframes, wizard flows, and interaction patterns.

**Key Topics:**
- Extraction wizard (4 steps)
- Download Manager panel
- Landing page structure
- Navigation and header
- All wireframes and layouts
- Concurrency model in UI

---

### [03-configuration-schema.md](03-configuration-schema.md)
**Data Configuration**

JSON configuration architecture that drives model, variable, and grid definitions.

**Key Topics:**
- Configuration file structure
- Model definitions
- Variable schemas
- Grid configuration (THREDDS-based lookup)
- Extrapolation settings
- Time zone configuration
- Validation rules

---

### [04-data-processing.md](04-data-processing.md)
**Extraction & Transformation**

OpenDAP request construction, chunking, interpolation, and aggregation logic.

**Key Topics:**
- Request performance insights
- Chunking strategy
- THREDDS-based grid lookup (KD-tree)
- Spatial interpolation (nearest neighbor, bilinear)
- Extrapolation for nearshore sites (IDW)
- Temporal aggregation
- Site management and validation
- OpenDAP request construction

---

### [05-storage-recovery.md](05-storage-recovery.md)
**Persistence & State Management**

IndexedDB storage, job state management, error handling, and recovery mechanisms.

**Key Topics:**
- Storage management (IndexedDB)
- Persistence model and limitations
- Error handling and retry logic
- Session recovery
- Job lifecycle states
- Browser storage constraints

---

### [06-output-specification.md](06-output-specification.md)
**Data Export Formats**

CSV and metadata file formats, conventions, and multi-resolution output options.

**Key Topics:**
- CSV output format (long format)
- Native vs aggregated output columns
- Metadata file structure (JSON)
- Time zone handling
- NaN conventions
- Numeric precision
- Multi-resolution output

---

### [07-visual-assets.md](07-visual-assets.md)
**Branding & Resources**

Asset inventory, landing page content, branding guidelines, and visual resources.

**Key Topics:**
- Asset inventory (images, videos, logos)
- Landing page layout and content
- Footer structure
- Color scheme and typography
- Logo usage guidelines
- Responsive image references

---

### [08-preprocessing-tools.md](08-preprocessing-tools.md)
**Configuration Generation & Grid Processing**

Tools and scripts for generating configuration files and processing grid shapefiles into optimized GeoJSON tiles.

**Key Topics:**
- Grid shapefile to GeoJSON conversion
- Model metadata extraction from NetCDF
- Configuration file generation workflow
- File size optimization strategies
- Tiling algorithms
- Deployment considerations

---

### [09-implementation-plan.md](09-implementation-plan.md)
**Implementation Plan & Developer Guide**

Staged implementation plan with design decisions, module structure, and coding hints for developers.

**Key Topics:**
- Design decisions (framework, build tools, libraries)
- Project structure and module organization
- 7-stage implementation roadmap
- Module dependencies
- Testing strategy
- Code patterns and examples for agents

---

### [10-implementation-tracker.md](10-implementation-tracker.md)
**Historical Implementation Progress**

Complete history of Stages 1-7 implementation. Archived for reference - not needed for current debugging work.

**Key Topics:**
- Task-by-task implementation progress
- Implementation notes and decisions
- Stage completion status
- Historical context

---

### [11-debug-tracker.md](11-debug-tracker.md)
**Current Bug Tracking**

Active tracker for bugs, issues, and refinements discovered during testing.

**Key Topics:**
- Active bugs (high/medium/low priority)
- Bug status and progress
- Completed fixes
- Outstanding Stage 7 tasks
- Testing notes

---

## Glossary

### Key Terms

**Extraction Job**  
A single logical request defined by sites, variables, depths, time range, and model. Produces one CSV file.

**Chunk**  
A single OpenDAP request retrieving data for one time block, all variables, a spatial cluster, and all depths.

**Download Manager**  
Global panel showing all extraction jobs (pending, downloading, completed, failed).

**Native Resolution**  
The temporal resolution at which model data is stored (hourly for Hydro, daily for BGC).

**Temporal Aggregation**  
Client-side computation of statistics (mean, median, min, max, percentiles) over daily or monthly periods.

**Spatial Interpolation**  
Method for mapping site coordinates to grid values: nearest neighbor or bilinear.

**IndexedDB**  
Browser-based storage for job metadata and downloaded chunks. Persistent across sessions but not reliable long-term.

**Grid Tiles**  
Pre-computed GeoJSON files containing grid cell geometries and indices for efficient spatial lookup.

---

## Document Relationships

```
                    00-index.md
                         |
         +---------------+---------------+
         |                               |
    01-architecture              All other modules
         |                               |
         +-------+-------+-------+-------+-------+-------+-------+-------+
         |       |       |       |       |       |       |       |       |
        02      03      04      05      06      07      08      09      10      11
        UI    Config   Data   Storage  Output  Assets  Preproc  Impl   History Debug
               
Cross-references exist between:
- 02 ↔ 04 (UI displays data processing options)
- 03 ↔ 04 (Configuration drives data processing)
- 04 ↔ 06 (Data processing produces output formats)
- 05 ↔ 04 (Storage persists chunks and jobs)
- 07 ↔ 02 (Assets used in UI)
- 09 → All (Implementation plan references all specs)
- 10 = Historical implementation tracking (archived)
- 11 = Active debugging and refinement tracking
```

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2026-02-05 | Initial modular specification created from single-document spec |
| 1.1 | 2026-02-07 | Renamed 10 to implementation tracker, added 11 for debugging phase |
When updating the specification:

1. Maintain consistency across documents
2. Update cross-references if structure changes
3. Increment version number in this index
4. Keep the glossary current
5. Ensure no contradictions between modules

---

## Notes

- All section numbers from the original specification are preserved where possible
- Cross-references use relative links between documents
- Each module is self-contained but may reference others for context
- The original monolithic specification remains at `../js-extract-tool-prototype-spec.md` for reference
