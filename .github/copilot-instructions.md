# GitHub Copilot Instructions - eReefs Data Extraction Tool

## Project Overview

This is a browser-based, single-page JavaScript application for extracting time series data from eReefs environmental models via OpenDAP. All processing happens client-side with no backend server.

---

## Before You Start

**Required Reading (in order):**

1. **[specs/00-index.md](../js-extract-tool-prototype/specs/00-index.md)** - Specification index and navigation
2. **[specs/09-implementation-plan.md](../js-extract-tool-prototype/specs/09-implementation-plan.md)** - Technology decisions, project structure, staged roadmap
3. **[specs/10-progress-tracker.md](../js-extract-tool-prototype/specs/10-progress-tracker.md)** - Current implementation status

**Quick Reference by Task:**
- Building UI: Read 01 → 02 → 07
- Data processing: Read 01 → 03 → 04
- Storage/persistence: Read 01 → 05
- Output generation: Read 01 → 06

---

## Key Constraints

- **No build step** - Pure ES6 modules, no bundler
- **No framework** - Vanilla JavaScript only
- **No SCSS** - Use CSS custom properties
- **CDN dependencies only** - Leaflet, kdbush
- **Modern browsers** - Chrome 90+, Firefox 88+, Safari 14+, Edge 90+

---

## Implementation Workflow

1. **Check current progress** - Review [specs/10-progress-tracker.md](../js-extract-tool-prototype/specs/10-progress-tracker.md)
2. **Select a task** - Work on tasks sequentially within current stage
3. **Review specifications** - Read relevant spec documents for the task
4. **Implement** - Follow patterns from [specs/09-implementation-plan.md](../js-extract-tool-prototype/specs/09-implementation-plan.md) §8
5. **Test** - Write/run unit tests as specified
6. **Update progress** - Mark task complete in [specs/10-progress-tracker.md](../js-extract-tool-prototype/specs/10-progress-tracker.md)


---

## Recording Progress

**After completing any task:**

1. Open `js-extract-tool-prototype/specs/10-progress-tracker.md`
2. Mark completed task with `[x]`
3. Add brief implementation notes if relevant
4. Update "Last Updated" date at top of file

---

## Development Server

**Always use Python for local serving:**

```bash
# From project root
python -m http.server 8080
```

Then open `http://localhost:8080` in browser or VS Code Simple Browser.

**Agent Usage:**
- Use `run_in_terminal` to start the server (set `isBackground=true`)
- Use `open_simple_browser` to preview the running application
- Changes to JS/CSS/HTML are reflected immediately (no build step)

---

## Testing

### Automated Unit Tests

Run tests in browser: `http://localhost:8080/test/test-runner.html`

Critical areas requiring tests:
- Time zone calculations (Australia/Brisbane)
- Grid cell lookups and spatial indexing
- Interpolation weights (bilinear, IDW)
- Aggregation statistics
- OpenDAP response parsing

### Manual Testing

Agents can start the server and open the browser for user testing:
1. Start Python server in background terminal
2. Open application in VS Code Simple Browser
3. User manually tests UI flows (wizard steps, downloads page)
4. User checks browser console for errors
5. User verifies visual appearance and interactions

**Note:** Agents cannot verify visual appearance or interact with the UI. Manual testing by humans is essential for UI components.

---

## Getting Help

- **Unclear requirements?** Check cross-references in [specs/00-index.md](../js-extract-tool-prototype/specs/00-index.md)
- **Code patterns?** See [specs/09-implementation-plan.md](../js-extract-tool-prototype/specs/09-implementation-plan.md) §8
- **Algorithm details?** See [specs/04-data-processing.md](../js-extract-tool-prototype/specs/04-data-processing.md)
- **Storage schema?** See [specs/05-storage-recovery.md](../js-extract-tool-prototype/specs/05-storage-recovery.md)

---

**Questions?** Refer to the full specification in `js-extract-tool-prototype/specs/` directory.

