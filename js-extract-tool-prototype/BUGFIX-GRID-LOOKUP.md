# Grid Lookup Bug Fix

**Date:** February 5, 2026  
**Issue:** Grid Lookup test failing with "Cannot read properties of undefined (reading 'length')"  
**Root Cause:** OpenDAP ASCII parser not correctly parsing grid variable responses

---

## Problem Description

The Grid Lookup test was failing with the error:
```
Cannot read properties of undefined (reading 'length')
```

User confirmed that THREDDS access works in other projects, indicating the issue was not CORS-related but a parsing bug in the code.

---

## Root Cause Analysis

The `parseGridVariable` function in `js/services/opendap.js` had two critical bugs:

### Bug 1: Skipping Data Lines
```javascript
// OLD (BUGGY) CODE:
if (!trimmed || trimmed.startsWith('[')) continue;
```

This line was **skipping all data lines** because OpenDAP ASCII format uses bracket notation:
```
[0][0], 25.43, 25.41, 25.39, ...
[0][1], 25.55, 25.52, 25.49, ...
```

The check `trimmed.startsWith('[')` caused the parser to skip every single data row.

### Bug 2: Incorrect Value Filtering
```javascript
// OLD (BUGGY) CODE:
.filter(v => !isNaN(v) || v !== v)
```

This filter logic was incorrect and removed valid values. The condition `v !== v` is only true for NaN, but `!isNaN(v)` is false for NaN, so the entire filter was backwards.

---

## Solution Implemented

### 1. Fixed parseGridVariable Function

**File:** `js/services/opendap.js` (lines 360-443)

**Key Improvements:**

1. **Proper regex matching** for OpenDAP ASCII format:
   ```javascript
   const dataMatch = trimmed.match(/^\[(\d+)\]\[(\d+)\],?\s*(.+)$/);
   ```

2. **Explicit header skipping**:
   ```javascript
   if (trimmed.includes('.latitude[') || 
       trimmed.includes('.longitude[') || 
       trimmed.includes('.botz[')) {
       continue; // Skip variable declaration lines
   }
   ```

3. **Correct value parsing** with proper NaN handling:
   ```javascript
   const values = valuesStr.split(',').map(v => {
       const val = v.trim();
       if (val === 'NaN' || val === '-99.0' || val === '') return NaN;
       const parsed = parseFloat(val);
       return isNaN(parsed) ? NaN : parsed;
   });
   ```

4. **Grid structure validation**:
   ```javascript
   if (grid.length === 0) {
       throw new ParseError('No grid data found in response');
   }
   ```

5. **Comprehensive error handling and logging**:
   ```javascript
   console.log('[parseGridVariable] Parsed grid:', {
       rows: grid.length,
       cols: grid[0]?.length,
       sampleValues: grid[0]?.slice(0, 3)
   });
   ```

### 2. Enhanced fetchGridData Function

**File:** `js/services/opendap.js` (lines 313-358)

Added detailed logging to track the entire fetch and parse pipeline:

```javascript
console.log('[OpenDAP] Latitude response length:', latResponse.length);
console.log('[OpenDAP] Latitude grid parsed:', latData.length, 'x', latData[0]?.length);
```

This helps identify exactly where failures occur in the pipeline.

### 3. Added Input Validation to GridLookup

**File:** `js/services/grid-lookup.js` (constructor)

Added validation to catch invalid grid data early:

```javascript
if (!latGrid || !Array.isArray(latGrid) || latGrid.length === 0) {
    throw new Error('Invalid latGrid: must be non-empty 2D array');
}
```

---

## Testing Instructions

### Step 1: Refresh Browser
The browser has cached the old buggy code. You must **force refresh**:
- **Windows:** `Ctrl + Shift + R` or `Ctrl + F5`
- **Mac:** `Cmd + Shift + R`

### Step 2: Re-run Grid Lookup Test

1. Navigate to: http://localhost:8080/test-stage2.html
2. Scroll to section 6: "Grid Lookup"
3. Click the button: **"Test Grid Lookup (takes ~10s)"**
4. Watch the console for detailed logging

### Expected Output (Success):

**UI Display:**
```
✓ Grid lookup created!

Wet cells indexed: [some number, e.g., 15000]
Grid dimensions: 600 x 400
```

**Console Output:**
```
[OpenDAP] Fetching grid data from THREDDS...
[OpenDAP] Latitude URL: https://thredds.nci.org.au/...
[OpenDAP] Starting parallel fetch of lat, lon, botz...
[OpenDAP] All responses received, parsing...
[parseGridVariable] Processing grid variable response (XX KB)
[parseGridVariable] Found X data lines
[parseGridVariable] Parsed grid: { rows: 600, cols: 400, sampleValues: [...] }
[OpenDAP] Latitude grid parsed: 600 x 400
[OpenDAP] Longitude grid parsed: 600 x 400
[OpenDAP] Bathymetry grid parsed: 600 x 400
[OpenDAP] Grid data fetched successfully
[GridLookup] Creating grid lookup with 600 x 400 cells
[GridLookup] Found XXXX wet cells (botz ≠ -99.0 and not NaN)
```

### If It Still Fails:

1. **Check browser console** for the detailed error logs
2. **Verify CORS** is disabled or proxy is working:
   - Try accessing: https://thredds.nci.org.au/thredds/dodsC/fx3/model_data/gbr4_2.0.ncml.ascii?latitude[0:1][0:1]
   - Should download an ASCII file, not show CORS error
3. **Copy console output** and share it for further diagnosis

---

## Files Modified

1. `js/services/opendap.js`
   - Lines 313-358: Enhanced `fetchGridData` with detailed logging
   - Lines 360-443: Complete rewrite of `parseGridVariable` function

2. `js/services/grid-lookup.js`
   - Constructor: Added input validation for grid arrays

---

## Next Steps

Once the Grid Lookup test passes:

1. ✅ All Stage 2 acceptance criteria are met
2. ✅ Commit Stage 2: `git add . && git commit -m "fix: OpenDAP grid parsing for Stage 2 completion"`
3. ✅ Update progress tracker: Mark Stage 2 complete in `specs/10-progress-tracker.md`
4. 🎯 Begin Stage 3: Storage Layer (IndexedDB implementation)

---

## Technical Details

### OpenDAP ASCII Response Format

The actual format returned by THREDDS for grid variables:

```
Dataset {
  Grid {
    Array:
      Float32 latitude[j = 600][i = 400];
    Maps:
      Int32 j[j = 600];
      Int32 i[i = 400];
  } latitude;
} gbr4_2.0.ncml;
---------------------------------------------
latitude.latitude[600][400]
[0][0], -28.6965, -28.6965, -28.6965, -28.6964, ...
[0][1], -28.6919, -28.6919, -28.6919, -28.6918, ...
[0][2], -28.6873, -28.6873, -28.6872, -28.6872, ...
...
```

Key characteristics:
- Data section starts after `-----` separator
- First line is variable name with dimensions: `latitude.latitude[600][400]`
- Each data line: `[j][i], value1, value2, value3, ...`
- All values for row `j` starting at column `i`

Our parser now correctly:
1. Splits on `-----` separator
2. Skips variable declaration line
3. Parses each `[j][i], values...` line with regex
4. Builds 2D array structure
5. Validates grid is non-empty

---

## Lessons Learned

1. **Error messages can be misleading** - "Cannot read properties of undefined" pointed to grid-lookup.js, but root cause was in opendap.js
2. **Always log data structures** - Added logging to see actual parsed grids helped identify the issue
3. **Test with real data sources** - The bug only appeared when fetching from THREDDS, not with mock data
4. **CORS errors can mask other issues** - User's clarification that CORS works was crucial for proper diagnosis

---

**Status:** Fix implemented, awaiting user test confirmation.
