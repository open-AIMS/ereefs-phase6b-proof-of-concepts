# 11 - Debug & Refinement Tracker

**Part of:** [eReefs Data Extraction Tool Specification](00-index.md)  
**Status:** Active  
**Last Updated:** February 7, 2026

---

## Overview

This document tracks bugs, issues, and refinements discovered during testing and use of the eReefs Data Extraction Tool. Full implementation is complete (Stages 1-7). This tracker focuses on quality improvements and bug fixes.

**Workflow:**
1. User describes bug or issue to agent
2. Agent investigates the problem
3. **Simple fix:** Agent implements fix directly, test manually with user
4. **Complex fix:** Agent documents detailed plan in `bugs/BUG-XXX.md`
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

---

## Related Documents

- [00-index.md](00-index.md) - Specification index
- [09-implementation-plan.md](09-implementation-plan.md) - Implementation guide
- [10-implementation-tracker.md](10-implementation-tracker.md) - Historical implementation progress
- `bugs/` - Detailed bug reports and plans

