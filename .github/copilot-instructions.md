# GitHub Copilot Instructions - eReefs Data Extraction Tool

## Project Overview

This is a browser-based, single-page JavaScript application for extracting time series data from eReefs environmental models via OpenDAP. All processing happens client-side with no backend server.

**Current Phase:** Debugging and refinement. All 7 implementation stages are complete. Focus is on bug fixes, testing, and quality improvements.

---

## Before You Start

**Essential Reading:**

1. **[specs/00-index.md](../js-extract-tool-prototype/specs/00-index.md)** - Specification index
2. **[specs/11-debug-tracker.md](../js-extract-tool-prototype/specs/11-debug-tracker.md)** - Active bugs and issues

**Quick Reference for Debugging:**
- Understanding a component: Read spec documents in `specs/` folder
- Bug investigation: Read relevant spec + examine actual code
- Complex refactors: Document plan in `bugs/BUG-XXX.md` before implementing. Read bugs/README.md for format.

---

## Key Constraints

- **No new libraries** - Use existing vanilla JavaScript implementation. 
- **No build step** - Pure ES6 modules. No SCSS
- **Modern browsers** - Chrome 90+, Firefox 88+, Safari 14+, Edge 90+

---

## Debugging Workflow

1. **User describes bug or issue** - Listen carefully to the problem description
2. **Investigate** - Examine relevant code, check specs, identify root cause
3. **Assess complexity:**
   - **Simple fix** → Implement directly, test manually with user
   - **Complex fix** → Document detailed plan in `bugs/BUG-XXX.md`
4. **Update tracker** - Add/update entry in [specs/11-debug-tracker.md](../js-extract-tool-prototype/specs/11-debug-tracker.md)
5. **For complex fixes:** Implementation happens in fresh context using bug report


---

## Recording Progress

**After investigating or fixing a bug:**

1. Assign bug number (BUG-001, BUG-002, etc.)
2. Update `js-extract-tool-prototype/specs/11-debug-tracker.md` with bug entry. Keep entry short.
3. For complex fixes: Create `js-extract-tool-prototype/bugs/BUG-XXX.md` with detailed plan
4. Update bug status when fixed (🔴 Open → 🟢 Fixed)

---

## Development Server

**Use Python for local serving:**

```bash
# From project root
C:/Users/elawrey/Anaconda3/python.exe -m http.server 8080
```
Absolute path to Python to avoid issues with PATH and virtual environments.
Then open `http://localhost:8080`.

No need to launch this server, just instruct the user to do the testing.


---

## Testing

**All testing is manual.** User will already have Python server and application running.

1. Agent makes code changes
2. User refreshes browser to test
3. User reports results (what works, what doesn't)
4. Agent iterates based on feedback

**Browser console:** User will check for JavaScript errors and report them.

**Note:** Agents cannot interact with the UI or verify visual appearance. All testing feedback comes from the user.

---

## Getting Help

- **Understanding system:** [specs/00-index.md](../js-extract-tool-prototype/specs/00-index.md) - Specification index
- **Algorithm details:** [specs/04-data-processing.md](../js-extract-tool-prototype/specs/04-data-processing.md)
- **Storage schema:** [specs/05-storage-recovery.md](../js-extract-tool-prototype/specs/05-storage-recovery.md)
- **Previous bugs:** Check `bugs/` folder for similar issues and solutions

---

**Questions?** Refer to the full specification in `js-extract-tool-prototype/specs/` directory.

