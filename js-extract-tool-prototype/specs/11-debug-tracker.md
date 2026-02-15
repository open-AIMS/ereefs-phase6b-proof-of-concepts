# 11 - Debug & Refinement Tracker

**Part of:** [eReefs Data Extraction Tool Specification](00-index.md)  
**Status:** Active  
**Last Updated:** February 8, 2026

---

## Overview

This document tracks bugs, issues, and refinements discovered during testing and use of the eReefs Data Extraction Tool. Full implementation is complete (Stages 1-7). This tracker focuses on quality improvements and bug fixes.

**Workflow:**
1. User describes bug or issue to agent
2. Agent investigates the problem
3. **Simple fix:** Agent implements fix directly, test manually with user
4. **Complex fix:** Agent documents detailed plan in `specs/bugs/BUG-XXX.md`
5. Agent updates this tracker with bug entry
6. Complex fixes implemented in fresh context by reading bug report

---

## Bugs

Track bugs one at a time with checkbox format. Mark `[x]` when fixed.

### Bugs

- [x] **BUG-001:** Date range calculation off by 1 and single-day selection blocked
  - **Fixed:** 2026-02-07
  - **Notes:** Changed validation from `<=` to `<` to allow same-day selection, added `+1` to duration calculation for inclusive range

- [x] **BUG-002:** Download completion time unreadable and missing duration
  - **Fixed:** 2026-02-07
  - **Notes:** Added `formatDateTimeLocal()` and `formatDuration()` functions to display completion time in local timezone (e.g., "2026-02-06 9:27 am") and show download duration (e.g., "2h 15m 30s")

- [x] **BUG-003:** Submit button not enabled when returning to Step 4 with cached validation
  - **Fixed:** 2026-02-07
  - **Notes:** Deferred `validationComplete` event dispatch using `setTimeout(..., 0)` to ensure wizard event listener is attached before event fires

- [x] **BUG-004:** Download progress not updating in UI
  - **Fixed:** 2026-02-07
  - **Notes:** Added custom event system (`job-updated` event) dispatched when jobs are updated in IndexedDB. Downloads page listens for events and updates individual job cards without full page refresh. Added `recentChunkTimes` field to job object to track last 10 chunk durations for time remaining estimate.

- [x] **BUG-005:** Progress bar expanding from center instead of left to right
  - **Fixed:** 2026-02-07
  - **Notes:** Added `position: relative` to `.progress-bar` container and `position: absolute`, `left: 0`, `top: 0` to `.progress-bar-fill` in downloads.css to ensure progress bar fill expands from left edge

- [x] **BUG-006:** Missing data - only first 4 time steps have values, rest empty
  - **Status:** 🟢 Fixed
  - **Priority:** CRITICAL
  - **Date Reported:** 2026-02-07
  - **Date Fixed:** 2026-02-07
  - **Description:** Requesting 4-day extraction returns only 4 time steps with values instead of 96 (4 days × 24 hours). OpenDAP request showed incorrect time range.
  - **Root Cause (Complete Chain):**
    1. `chunk-manager.js` correctly calculated `timeStartIndex` and `timeEndIndex` (e.g., 81816:81911 = 96 hours)
    2. But `download-manager.js` only passed `chunk.timeStart` and `chunk.timeEnd` (date strings) to OpenDAP URL constructor
    3. `opendap.js` then **recalculated** time indices from those date strings instead of using the pre-calculated values
    4. This recalculation used date-only strings (losing time component), resulting in 72 hours instead of 96
  - **Fix:** Modified `constructOpenDAPUrl()` in opendap.js to accept optional `timeStartIndex` and `timeEndIndex` parameters. Modified `download-manager.js` to pass the pre-calculated indices from the chunk. OpenDAP URL now uses correct pre-calculated time ranges instead of recalculating from date strings.

- [x] **BUG-007:** Wrong interpolation method recorded in CSV
  - **Status:** 🟢 Fixed
  - **Priority:** CRITICAL
  - **Date Reported:** 2026-02-07
  - **Date Fixed:** 2026-02-07
  - **Description:** CSV shows `interpolation: bilinear` when user selected nearest neighbour. OpenDAP request downloads 3×3 pixels when 1×1 expected.
  - **Root Cause:** Bounding box calculation in `calculateBoundingBox()` always expanded by 1 pixel regardless of interpolation method.
  - **Fix:** Added conditional check for `jobConfig.interpolation`. Only expand bbox by 1 pixel when 'bilinear' is selected. For 'nearest', use exact cell indices without expansion.

- [x] **BUG-008:** Datetime format in CSV - UTC with seconds instead of Brisbane local time
  - **Status:** 🟢 Fixed
  - **Priority:** MEDIUM
  - **Date Reported:** 2026-02-07
  - **Date Fixed:** 2026-02-07
  - **Description:** CSV times in UTC format with seconds (e.g., `2019-12-31T14:00:00.000Z`) instead of Brisbane local time without seconds (e.g., `2020-01-01T00:00`). Causes user confusion when date selected is different from date in output.
  - **Root Cause:** CSV generator used `formatDateTimeUTC()` which outputs ISO8601 format with seconds and 'Z' suffix.
  - **Fix:** Created new function `formatDateTimeBrisbaneNoSeconds()` that converts UTC timestamps to Brisbane local time (UTC+10) and formats as YYYY-MM-DDTHH:MM (no seconds, no timezone suffix). Updated `formatNativeRow()` to use new function. Updated metadata to document Brisbane time format.

- [x] **BUG-009:** Step 1 & 4 maps zoom too far for single point
  - **Status:** 🟢 Fixed
  - **Priority:** LOW
  - **Date Reported:** 2026-02-08
  - **Date Fixed:** 2026-02-08
  - **Description:** When Step 1 (Add Sites) or Step 4 (Review) displays only a single site, the map auto-zooms ~6 levels too far (approaches maximum zoom), making the interface feel excessive for data with 1-4 km grid resolution.
  - **Root Cause:** `fitBounds()` calls in both `addMarkersForSites()` (Step 4) and `refreshSitesOnMap()` (Step 1) had no `maxZoom` parameter, allowing Leaflet to zoom indefinitely for point features.
  - **Fix:** Added `maxZoom: 12` parameter to `fitBounds()` options in both `step-review.js` and `step-sites.js`. Zoom level 12 provides reasonable coverage for 1-4 km grid resolution without excessive detail.

- [x] **BUG-010:** Interpolation shows "bilinear" in CSV when "nearest" was selected
  - **Status:** 🟢 Fixed
  - **Priority:** HIGH
  - **Date Reported:** 2026-02-08
  - **Date Fixed:** 2026-02-08
  - **Description:** CSV output shows `interpolation: bilinear` even when user selected "nearest neighbour" in Step 3. Step 4 map correctly shows single grid cell for nearest neighbour.
  - **Root Cause:** `grid-lookup.js` line 208 hardcoded `method: 'bilinear'` for all "inside" points, ignoring the user's interpolation selection from Step 3.
  - **Fix:** Modified `classifyPoint()` in grid-lookup.js to accept `interpolation` parameter and use it instead of hardcoding. Updated step-review.js to pass `wizardState.interpolation` to classifyPoint().

- [x] **BUG-011:** Distance shows 0.00 km in CSV when Step 4 showed 2.98 km
  - **Status:** 🟢 Fixed
  - **Priority:** MEDIUM
  - **Date Reported:** 2026-02-08
  - **Date Fixed:** 2026-02-08
  - **Description:** CSV output shows `distance_km: 0.00` for all sites, even though Step 4 validation table correctly displayed the distance to nearest grid cell (e.g., 2.98 km).
  - **Root Cause:** In wizard.js line ~252, when mapping validation results to job config sites, the `distanceKm` field was not included in the mapping. CSV generator then fell back to `0` when the field was missing.
  - **Fix:** Added `distanceKm: s.distanceKm || 0` to the site mapping in wizard.js so the validated distance is preserved in the job config and available for CSV output.

- [x] **BUG-012:** Model cards missing descriptions and wasting vertical space
  - **Status:** 🟢 Fixed
  - **Priority:** LOW
  - **Date Reported:** 2026-02-08
  - **Date Fixed:** 2026-02-08
  - **Description:** Model selection cards in Step 2 only displayed model name, time resolution, and date range on separate lines. Configuration included useful `description` field that wasn't shown to users. Cards wasted vertical space with multi-line layout.
  - **Root Cause:** Template in `step-variables.js` didn't include `model.description`. Time resolution and date range were on separate lines in column layout.
  - **Fix:** Added `model-description` div to display description text. Combined time resolution and date range into single line separated by bullet (•). Changed `.model-info` CSS from `flex-direction: column` to `row` for inline layout. Added CSS styling for `.model-description` with appropriate spacing.

- [x] **BUG-013:** Resource loading fails on GitHub Pages due to absolute paths
  - **Status:** 🟢 Fixed
  - **Priority:** HIGH
  - **Date Reported:** 2026-02-08
  - **Date Fixed:** 2026-02-08
  - **Description:** Application fails to load configuration and boundary data when deployed to GitHub Pages. Fetch requests for `/config/models.json` and `/assets/data/GBR4_boundary.json` return 404 errors. Works correctly on local Python development server.
  - **Root Cause:** Absolute paths starting with `/` resolve relative to domain root. On GitHub Pages at `https://username.github.io/repo-name/js-extract-tool-prototype/`, the fetch for `/config/models.json` looks for `https://username.github.io/config/models.json` instead of the correct path `https://username.github.io/repo-name/js-extract-tool-prototype/config/models.json`.
  - **Fix:** Changed all resource fetch calls from absolute paths to relative paths: `/config/models.json` → `./config/models.json` and `/assets/data/GBR4_boundary.json` → `./assets/data/GBR4_boundary.json`. Updated three files: `config-loader.js`, `step-sites.js`, and `step-review.js`.

- [x] **BUG-014:** Extracted values differ from ncaggregate production system
  - **Status:** 🟢 Fixed
  - **Priority:** CRITICAL
  - **Date Reported:** 2026-02-11
  - **Date Fixed:** 2026-02-12
  - **Plan:** `specs/bugs/BUG-014-value-mismatch-vs-ncaggregate.md`
  - **Description:** JS prototype produces different values than ncaggregate for identical inputs. Four algorithmic differences: (1) weight formula 1/d² vs 1/d, (2) Haversine km vs Euclidean degrees, (3) 4 vs 6 neighbours, (4) bilinear/nearest/IDW classification vs unified weighted averaging, (5) global KNN search vs expanding box search.
  - **Root Cause:** JS prototype used different algorithms than Java ncaggregate production system. Ncaggregate uses: (1) linear inverse weights (1/d), (2) Euclidean distance in degrees, (3) 6 nearest neighbours, (4) unified weighted averaging for all sites, (5) expanding box search starting from site and increasing by 0.03° increments up to 6 times.
  - **Fix:** Made 5 code changes to align with ncaggregate: (1) Added `calculateLinearIDWWeights()` to geometry.js using 1/d formula, (2) Changed distance calculation to Euclidean in degrees, (3) Updated to 6 neighbours, (4) Simplified to always use weighted averaging, (5) Implemented expanding box search algorithm in `findNearestWetCells()` matching `ExtractionSiteListBuilder.java`. Created functional test at `test/functional-test-expanding-box.html` to verify extracted values match ncaggregate output.

---

## Related Documents

- [00-index.md](00-index.md) - Specification index
- [09-implementation-plan.md](09-implementation-plan.md) - Implementation guide
- [10-implementation-tracker.md](10-implementation-tracker.md) - Historical implementation progress
- `specs/bugs/` - Detailed bug reports and plans
