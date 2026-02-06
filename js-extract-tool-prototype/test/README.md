# Unit Tests

This directory contains unit tests for the eReefs Data Extraction Tool.

## Running Tests

### 1. Start Local Server

```bash
# From project root
cd js-extract-tool-prototype
python -m http.server 8080
```

### 2. Open Test Runner

Navigate to: **http://localhost:8080/test/test-runner.html**

Tests will run automatically when the page loads.

## Test Files

| File | Description |
|------|-------------|
| `test-framework.js` | Minimal test framework (describe, it, expect) |
| `test-runner.html` | Browser-based test runner with UI |
| `unit/dates.test.js` | Date/time utilities and timezone handling |
| `unit/geometry.test.js` | Spatial operations (point-in-polygon, distance) |
| `unit/csv-parser.test.js` | CSV parsing with various formats |
| `unit/opendap.test.js` | OpenDAP URL construction and response parsing |
| `unit/storage.test.js` | **IndexedDB storage layer (Stage 3)** |

## Test Framework

Simple framework with no external dependencies:

```javascript
describe('My Test Suite', () => {
    before(async () => {
        // Setup before all tests
    });

    beforeEach(async () => {
        // Setup before each test
    });

    it('should do something', async () => {
        const result = await myFunction();
        expect(result).toBe(42);
    });

    afterEach(async () => {
        // Cleanup after each test
    });

    after(async () => {
        // Cleanup after all tests
    });
});
```

## Assertions

- `expect(actual).toBe(expected)` - Strict equality (===)
- `expect(actual).toEqual(expected)` - Deep equality (JSON comparison)
- `expect(actual).toBeCloseTo(expected, precision)` - Numeric approximation
- `expect(actual).toBeDefined()` - Not undefined
- `expect(actual).toBeNull()` - Null check
- `expect(actual).toBeGreaterThan(expected)` - Numeric comparison
- `expect(actual).toBeLessThan(expected)` - Numeric comparison
- `expect(actual).toContain(item)` - Array contains
- `expect(fn).toThrow()` - Function throws error

## Test Coverage

### Stage 1: Foundation ✅
- Basic HTML structure
- CSS styling
- Router

### Stage 2: Data Services ✅
- Configuration loading
- OpenDAP requests
- Grid lookup with spatial indexing
- Date/time utilities
- CSV parsing
- Geometry operations

### Stage 3: Storage Layer ✅
- IndexedDB wrapper
- Jobs store (CRUD, state machine, progress tracking)
- Chunks store (storage, retrieval, reconstruction)
- Aggregations store
- Integration tests

## Debugging

1. **Open Browser Console** (F12) to see detailed logs
2. **Check IndexedDB** in Application tab (Chrome DevTools)
3. **Network Tab** to monitor OpenDAP requests
4. **Breakpoints** in test files for step-through debugging

## Common Issues

### Tests Not Loading
- Ensure server is running on port 8080
- Check browser console for import errors
- Verify all test files exist in `unit/` directory

### IndexedDB Tests Failing
- Clear browser data (IndexedDB may have old data)
- Check for quota exceeded errors
- Ensure database closes properly after tests

### CORS Errors
- OpenDAP tests may fail due to CORS restrictions
- Use browser extension to disable CORS (development only)
- Or mock OpenDAP responses in tests

## Next Steps

After Stage 3 completion, the next test suites will be:

- **Stage 4:** Wizard UI component tests
- **Stage 5:** Download manager and chunking tests
- **Stage 6:** Aggregation and CSV generation tests
