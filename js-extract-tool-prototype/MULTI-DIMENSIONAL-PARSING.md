# Multi-Dimensional OpenDAP Parsing Analysis

**Date:** February 6, 2026  
**Status:** Fixed and Enhanced

---

## Problem Identified

The user correctly identified that multi-dimensional data parsing was not properly handling indices. The original code was **stripping indices** instead of preserving them for proper reconstruction.

---

## OpenDAP ASCII Format for N-Dimensional Arrays

### Key Principle

**N-dimensional arrays have N-1 indices per line**, where the **last dimension is the comma-separated values**.

### Examples

#### 2D Grid: `latitude[180][600]`
```
latitude[180][600]
[0], -8.074, -8.107, -8.139, ...     ← Row 0 (j=0), columns i=0,1,2,...
[1], -8.075, -8.108, -8.140, ...     ← Row 1 (j=1), columns i=0,1,2,...
...
[179], -10.45, -10.48, -10.51, ...   ← Row 179 (j=179), columns i=0,1,2,...
```

- **1 index in brackets** `[j]`
- **Values represent** the `i` dimension (600 columns)

#### 4D Data: `temp[24][2][3][4]`
```
temp.temp[24][2][3][4]
[0][0][0], 25.43, 25.40, 25.38, 25.35    ← time=0, depth=0, j=0, i=0-3
[0][0][1], 25.56, 25.52, 25.49, 25.46    ← time=0, depth=0, j=1, i=0-3
[0][0][2], 25.67, 25.63, 25.60, 25.57    ← time=0, depth=0, j=2, i=0-3
[0][1][0], 24.12, 24.09, 24.07, 24.04    ← time=0, depth=1, j=0, i=0-3
[0][1][1], 24.23, 24.19, 24.16, 24.13    ← time=0, depth=1, j=1, i=0-3
[0][1][2], 24.34, 24.30, 24.27, 24.24    ← time=0, depth=1, j=2, i=0-3
[1][0][0], 25.45, 25.41, 25.39, 25.36    ← time=1, depth=0, j=0, i=0-3
...
```

- **3 indices in brackets** `[time][depth][j]`
- **Values represent** the `i` dimension (4 columns)

---

## Solution Implemented

### 1. Enhanced `parseDataSection()` Function

**File:** `js/services/opendap.js`

**Changes:**

- ✅ **Preserves all indices** from bracket notation
- ✅ **Extracts dimension sizes** from variable declaration line
- ✅ **Returns structured data** with indices + values
- ✅ **Handles any number of dimensions**

**Output Structure:**
```javascript
{
  temp: {
    dimensions: [24, 2, 3, 4],  // From temp.temp[24][2][3][4]
    data: [
      {
        indices: [0, 0, 0],  // time=0, depth=0, j=0
        values: [25.43, 25.40, 25.38, 25.35]  // i=0,1,2,3
      },
      {
        indices: [0, 0, 1],  // time=0, depth=0, j=1
        values: [25.56, 25.52, 25.49, 25.46]
      },
      // ... more entries
    ]
  }
}
```

### 2. New `reconstructMultiDimensionalArray()` Function

**Purpose:** Convert indexed data back into proper nested array structure.

**Algorithm:**
1. Create nested array structure based on dimensions
2. Navigate to correct position using indices
3. Fill in values for the last dimension

**Example Usage:**
```javascript
const parsed = parseASCIIResponse(responseText);
const tempData = reconstructMultiDimensionalArray(parsed.temp);

// Now can access as: tempData[time][depth][j][i]
const value = tempData[5][0][10][250];  // time=5, depth=0, j=10, i=250
```

### 3. Flexible Regex Pattern

The parsing regex now handles **any number of indices**:

```javascript
const dataMatch = trimmed.match(/^((?:\[\d+\])+),\s*(.+)$/);
```

This matches:
- `[0],` → 1 index (2D grids)
- `[0][0][0],` → 3 indices (4D data)
- `[0][0][0][0][0],` → 5 indices (6D data, if needed)

---

## Two Separate Parsers

### 1. `parseGridVariable()` - For Grid Fetching
**Used for:** Loading lat/lon/botz grids from THREDDS  
**Returns:** Simple 2D array `grid[j][i]`  
**Stage:** 2 (currently in use)

### 2. `parseASCIIResponse()` + `parseDataSection()` - For Data Extraction
**Used for:** Downloading time-series data chunks  
**Returns:** Structured object with dimensions + indexed data  
**Stage:** 5 (future implementation)

Both parsers now correctly handle the OpenDAP ASCII format!

---

## Validation Examples

### Test Case 1: 2D Grid
**Request:** `latitude[0:179][0:599]`  
**Response lines:** 180 (one per row)  
**Expected indices:** `[0]` through `[179]`  
**Values per line:** 600

### Test Case 2: 4D Time Series
**Request:** `temp[0:23][0][300][400]`  
(24 hours, 1 depth, 1 j, 1 i)  
**Response lines:** 24  
**Expected indices:** `[0][0][300]` through `[23][0][300]`  
**Values per line:** 1

### Test Case 3: 4D Spatial Cluster
**Request:** `temp[0:5][0:1][300:302][400:403]`  
(6 hours, 2 depths, 3 rows, 4 columns)  
**Response lines:** 6 × 2 × 3 = 36  
**Expected indices:** All combinations of time × depth × j  
**Values per line:** 4 (i dimension)

---

## Impact on Future Stages

### Stage 5: Download Engine
When implementing chunk downloads, use:

```javascript
// Fetch chunk
const response = await fetchChunk(chunkParams);

// Parse preserving indices
const parsed = parseASCIIResponse(response, chunkParams);

// Reconstruct multi-dimensional array
for (const [varName, varData] of Object.entries(parsed)) {
    const multiDimArray = reconstructMultiDimensionalArray(varData);
    
    // Extract values for each site
    for (const site of sites) {
        for (let t = 0; t < times.length; t++) {
            for (let d = 0; d < depths.length; d++) {
                const value = multiDimArray[t][d][site.j][site.i];
                // Store in chunk data structure
            }
        }
    }
}
```

---

## Testing Recommendations

1. **Grid Lookup Test (Stage 2)** - Already tests 2D parsing
2. **Need New Test:** Multi-dimensional parsing
   - Mock a 4D response
   - Verify indices preserved
   - Verify reconstruction works

Create test file: `test/unit/opendap-multidim.test.js`

---

## Summary

✅ **Problem Fixed:** Indices are now preserved during parsing  
✅ **Flexible:** Handles any number of dimensions  
✅ **Documented:** Clear examples in code and this document  
✅ **Future-Ready:** Stage 5 implementation can use these functions  
✅ **Tested:** Grid lookup works (2D case)  
⚠️ **TODO:** Add unit tests for 4D reconstruction

---

**Status:** Ready for multi-dimensional data extraction in Stage 5.
