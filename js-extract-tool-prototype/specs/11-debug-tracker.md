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

## Active Bugs

Track bugs one at a time with checkbox format. Mark `[x]` when fixed.

### Bugs

- [x] **BUG-001:** Date range calculation off by 1 and single-day selection blocked
  - **Fixed:** 2026-02-07
  - **Notes:** Changed validation from `<=` to `<` to allow same-day selection, added `+1` to duration calculation for inclusive range

- [x] **BUG-002:** Download completion time unreadable and missing duration
  - **Fixed:** 2026-02-07
  - **Notes:** Added `formatDateTimeLocal()` and `formatDuration()` functions to display completion time in local timezone (e.g., "2026-02-06 9:27 am") and show download duration (e.g., "2h 15m 30s")

---

## Completed Fixes

Mark bugs as complete when fixed and tested.

- [x] **BUG-000:** Example bug entry format
  - **Fixed:** 2026-02-07
  - **Notes:** Brief summary of the fix

- [x] **BUG-001:** Date range calculation off by 1 and single-day selection blocked
  - **Fixed:** 2026-02-07
  - **Notes:** Changed validation from `<=` to `<` to allow same-day selection, added `+1` to duration calculation for inclusive range

- [x] **BUG-002:** Download completion time unreadable and missing duration
  - **Fixed:** 2026-02-07
  - **Notes:** Added `formatDateTimeLocal()` and `formatDuration()` functions to display completion time in local timezone (e.g., "2026-02-06 9:27 am") and show download duration (e.g., "2h 15m 30s")

---

## Outstanding Stage 7 Tasks

From implementation phase - not bugs, but incomplete features:

- [ ] **7.10:** Session recovery on page load (global init in app.js)
- [ ] **7.11:** Mobile responsive polish (test on actual devices)
- [ ] **7.12:** Cross-browser testing (Chrome, Firefox, Safari, Edge)
- [ ] **7.13:** Performance optimization (virtual scrolling for large job lists)

---

## Testing Notes

Record manual testing observations, browser-specific issues, performance concerns, etc.

---

## Related Documents

- [00-index.md](00-index.md) - Specification index
- [09-implementation-plan.md](09-implementation-plan.md) - Implementation guide
- [10-implementation-tracker.md](10-implementation-tracker.md) - Historical implementation progress
- `bugs/` - Detailed bug reports and plans

