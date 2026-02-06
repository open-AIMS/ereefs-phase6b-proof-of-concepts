# Testing Stage 2 Data Services

## Quick Start

1. **Start development server:**
   ```bash
   cd js-extract-tool-prototype
   python -m http.server 8080
   ```

2. **Choose a testing method:**

---

## Option 1: Interactive Test Page (Recommended)

Open `http://localhost:8080/test-stage2.html` in your browser.

**Features:**
- ✅ Visual test interface with buttons
- ✅ Tests configuration loading
- ✅ Tests date/time utilities
- ✅ Tests CSV parsing
- ✅ Tests geometry calculations
- ✅ Tests OpenDAP URL construction
- ⚠️ Grid lookup tests (requires THREDDS access)

**What to test:**
1. Click each test button
2. Check results displayed on page
3. Open browser DevTools console for detailed logs
4. Verify all tests pass (green checkmarks)

---

## Option 2: Unit Test Runner

Open `http://localhost:8080/test/test-runner.html` in your browser.

**Features:**
- ✅ Automated unit tests
- ✅ Pass/fail indicators
- ✅ Test summary statistics

**Test Coverage:**
- `dates.test.js` - 7 tests
- `csv-parser.test.js` - 8 tests  
- `geometry.test.js` - 9 tests
- `opendap.test.js` - 6 tests

**Total: 30 unit tests**

---

## Option 3: Browser Console Testing

Open `http://localhost:8080/` and DevTools console.

### Test Configuration Loading

```javascript
import { loadConfiguration, getModelConfig } from './js/services/config-loader.js';

// Load configuration
const config = await loadConfiguration();
console.log('Models:', config.models.length);

// Get specific model
const gbr4 = await getModelConfig('gbr4_hydro_v2');
console.log('GBR4 depths:', gbr4.depths.values.length);
```

### Test Date Utilities

```javascript
import { dateToTimeIndex, daysBetween } from './js/utils/dates.js';

const config = await loadConfiguration();
const model = config.models[0];

// Calculate time index
const index = dateToTimeIndex('2020-01-15', model.time);
console.log('Time index:', index);

// Calculate days between
const days = daysBetween('2020-01-01', '2020-01-31');
console.log('Days:', days); // Should be 31
```

### Test CSV Parsing

```javascript
import { parseCSV } from './js/utils/csv-parser.js';

const csv = `name,latitude,longitude
Davies Reef,-18.82,147.63
Moore Reef,-16.50,145.93`;

const result = parseCSV(csv);
console.log('Parsed sites:', result.sites);
```

### Test Geometry

```javascript
import * as geometry from './js/utils/geometry.js';

// Test point in polygon
const polygon = [[147, -18], [148, -18], [148, -19], [147, -19]];
const inside = geometry.pointInPolygon(-18.5, 147.5, polygon);
console.log('Point inside:', inside); // Should be true

// Test distance
const dist = geometry.haversineDistance(-18.82, 147.63, -16.50, 145.93);
console.log('Distance (km):', dist.toFixed(2));

// Test weights
const corners = {
    c00: {lat: -18.0, lon: 147.0},
    c10: {lat: -18.0, lon: 148.0},
    c01: {lat: -19.0, lon: 147.0},
    c11: {lat: -19.0, lon: 148.0}
};
const weights = geometry.calculateBilinearWeights(-18.5, 147.5, corners);
console.log('Bilinear weights:', weights);
```

### Test OpenDAP URL Construction

```javascript
import { constructOpenDAPUrl } from './js/services/opendap.js';
import { getModelConfig } from './js/services/config-loader.js';

const model = await getModelConfig('gbr4_hydro_v2');

const url = constructOpenDAPUrl({
    model: model,
    startDate: '2020-01-01',
    endDate: '2020-01-05',
    variables: ['temp', 'salt'],
    depths: [-0.5, -1.5],
    spatialExtent: { iMin: 100, iMax: 110, jMin: 200, jMax: 210 }
});

console.log('OpenDAP URL:', url);
```

---

## Testing Grid Lookup (Advanced)

⚠️ **Note:** Grid lookup tests require fetching data from THREDDS servers, which may be blocked by CORS in browsers.

### Workaround Options:

1. **Disable CORS (Development Only):**
   - Chrome: `chrome.exe --disable-web-security --user-data-dir="C:/temp/chrome-dev"`
   - Firefox: Install CORS Everywhere extension

2. **Use CORS Proxy:**
   ```javascript
   // Not recommended for production
   ```

3. **Test with Mock Data:**
   Create fixture files in `test/fixtures/` with sample grid data

### If CORS is Disabled:

```javascript
import { createGridLookup, validateSites } from './js/services/grid-lookup.js';
import { getModelConfig } from './js/services/config-loader.js';

const model = await getModelConfig('gbr4_hydro_v2');

// This will take 10-15 seconds
console.log('Fetching grid data...');
const gridLookup = await createGridLookup(model);
console.log('Wet cells indexed:', gridLookup.wetCells.length);

// Test site classification
const sites = [
    {name: 'Davies Reef', lat: -18.82, lon: 147.63},
    {name: 'Cairns', lat: -16.92, lon: 145.78}
];

const validated = await validateSites(sites, model, [-0.5, -9.0]);
console.log('Validated sites:', validated);
```

---

## Expected Test Results

### ✅ Configuration Loading
- Should load 2 models (GBR4, GBR1)
- GBR4 should have 47 depth levels
- GBR1 should have 44 depth levels

### ✅ Date Utilities
- Time index calculations should return positive integers
- Brisbane timezone should be UTC+10
- Date arithmetic should be accurate

### ✅ CSV Parser
- Should handle standard and alternative column names
- Should validate lat/lon ranges
- Should handle quoted fields with commas

### ✅ Geometry
- Point-in-polygon should work correctly
- Distances should be in kilometers
- Interpolation weights should sum to 1.0

### ✅ OpenDAP URLs
- Should construct valid ASCII request URLs
- Should include all dimensions: time, depth, lat, lon
- Should handle multiple variables and depths

---

## Troubleshooting

### Port 8080 Already in Use
```bash
python -m http.server 8081  # Use different port
# Then access http://localhost:8081
```

### Module Import Errors
- Make sure you're accessing via `http://localhost:8080`, not `file://`
- Check browser console for CORS errors
- Ensure all file paths use forward slashes

### CORS Errors with THREDDS
- This is expected for grid lookup tests
- Use test page which gracefully handles CORS errors
- Grid lookup tests will be skipped if THREDDS is inaccessible

### Tests Timing Out
- Grid lookup tests fetch real data (~10-15 seconds)
- Increase timeout or skip these tests for quick verification

---

## Next Steps

After verifying Stage 2:
1. **Commit changes:**
   ```bash
   git add .
   git commit -m "Stage 2 complete: Data services with unit tests"
   ```

2. **Proceed to Stage 3:** Storage Layer (IndexedDB)
   See `specs/09-implementation-plan.md` for details

---

## Test Checklist

- [ ] Configuration loads without errors
- [ ] All active models retrieved correctly
- [ ] Date conversions work for Brisbane timezone
- [ ] Time index calculations return valid numbers
- [ ] CSV parsing handles various formats
- [ ] CSV validation catches invalid data
- [ ] Point-in-polygon works correctly
- [ ] Distance calculations return reasonable values
- [ ] Bilinear weights sum to 1.0
- [ ] IDW weights sum to 1.0
- [ ] OpenDAP URLs construct correctly
- [ ] Unit test runner shows all tests passing
- [ ] No console errors (except expected CORS warnings)

