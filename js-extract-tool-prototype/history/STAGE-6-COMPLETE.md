# Stage 6 Complete - Output Generation

**Date:** February 6, 2026  
**Status:** ✅ Complete

---

## Summary

Stage 6 implementation is complete. All CSV generation and temporal aggregation functionality has been implemented according to specifications.

---

## Files Created

### 1. `js/services/csv-generator.js` (563 lines)
Complete CSV and metadata generation service:
- **generateNativeCSV()** - Generates CSV at native temporal resolution (hourly/daily)
- **generateAggregatedCSV()** - Generates CSV with daily/monthly statistics
- **generateMetadataJSON()** - Full provenance metadata file
- **Download functions** - downloadNativeCSV, downloadAggregatedCSV, downloadMetadata
- **Formatting** - Proper numeric precision, NaN as empty cell, UTC timestamps

### 2. `js/workers/aggregation-worker.js` (327 lines)
Web Worker for background aggregation computation:
- **Temporal grouping** - Daily and monthly period boundaries
- **Statistics** - mean, median, min, max, p5, p95
- **NaN handling** - >5% missing → output NaN
- **Progress reporting** - Updates via postMessage
- **IndexedDB access** - Loads chunks directly in worker thread

### 3. `js/services/aggregation-service.js` (138 lines)
Main thread interface for aggregation:
- **computeAggregation()** - Creates worker, manages lifecycle
- **Progress events** - CustomEvents for UI to listen
- **Job state updates** - Updates aggregationProgress and availableOutputs
- **Error handling** - Graceful error handling with state updates

---

## Files Modified

### 1. `js/utils/dates.js`
Added formatting functions:
- **formatDateTimeBrisbane()** - Format timestamp in Brisbane time (UTC+10)
- **formatDateTimeUTC()** - Format timestamp as UTC with Z suffix

### 2. `js/storage/jobs-store.js`
Added compatibility functions:
- **getJobById()** - Alias for getJob()
- **updateJobAggregationProgress()** - Updated signature to accept object parameter

### 3. `js/storage/chunks-store.js`
Added compatibility function:
- **getChunksByJobId()** - Alias for getChunksForJob()

### 4. `js/storage/aggregations-store.js`
Added compatibility function:
- **getAggregationByJobAndPeriod()** - Alias for getAggregation()

### 5. `js/services/config-loader.js`
Added compatibility function:
- **getConfigById()** - Alias for getModelConfig()

---

## Key Implementation Details

### CSV Output Format

**Native Resolution (Hourly):**
```csv
# eReefs Data Extraction
# Model: gbr1_hydro_v2
# Extracted: 2026-02-06T10:30:00+10:00
# Full metadata: download separately from extraction tool
datetime,variable,depth,site_name,latitude,longitude,value,distance_km,interpolation
2020-01-01T00:00:00Z,temp,-2.35,Myrmidon Reef,-18.265599,147.389028,25.4321,0.42,nearest
```

**Aggregated (Daily/Monthly):**
```csv
start_datetime,end_datetime,variable,depth,site_name,latitude,longitude,mean,min,max,distance_km,interpolation
2020-01-01T00:00:00Z,2020-01-01T23:59:59Z,temp,-2.35,Myrmidon Reef,-18.265599,147.389028,25.4254,24.8901,26.0123,0.42,nearest
```

### Numeric Precision
- Latitude/Longitude: 6 decimal places
- Depth: 2 decimal places
- Values/Statistics: 6 significant figures
- Distance: 2 decimal places

### NaN Handling
- Output: Empty cell (not "NaN" string)
- Aggregation: >5% missing → output NaN, otherwise exclude from calculation

### Time Zone Convention
- **Storage/Output:** UTC (ISO 8601 with Z suffix)
- **UI Display:** Brisbane time (UTC+10)
- **Rationale:** UTC for unambiguous data exchange, Brisbane for user-facing display

### Aggregation Algorithm

**Daily Aggregation:**
1. Group time series by date (UTC day boundaries)
2. Compute statistics for each group
3. Store with period start/end timestamps

**Monthly Aggregation:**
1. Group time series by year-month
2. Handle variable month lengths (28-31 days)
3. Compute statistics for each month
4. Store with period start/end timestamps

**Statistics:**
- **mean:** Always included (arithmetic mean)
- **median:** 50th percentile
- **min/max:** Minimum/maximum values
- **p5/p95:** 5th and 95th percentiles

### Web Worker Design

**Advantages:**
- Non-blocking UI during aggregation
- Progress reporting via postMessage
- Direct IndexedDB access (workers support IndexedDB)
- Isolated execution context

**Communication:**
```javascript
// Main thread → Worker
worker.postMessage({ jobId, period, statistics });

// Worker → Main thread
self.postMessage({ type: 'progress', percent: 45, message: 'Computing...' });
self.postMessage({ type: 'complete', result: aggregatedData });
self.postMessage({ type: 'error', message: 'Error description' });
```

---

## Integration Points

### For Stage 7 (Downloads Page)

The Downloads page will need to:

1. **Display download buttons:**
   ```javascript
   import { downloadNativeCSV, downloadMetadata } from '../services/csv-generator.js';
   
   // Native resolution download
   downloadButton.addEventListener('click', () => {
       downloadNativeCSV(jobId);
       downloadMetadata(jobId);
   });
   ```

2. **Trigger aggregation:**
   ```javascript
   import { computeAggregation } from '../services/aggregation-service.js';
   
   // Start daily aggregation
   aggregateButton.addEventListener('click', async () => {
       await computeAggregation(jobId, 'daily', ['mean', 'min', 'max']);
   });
   ```

3. **Listen for progress:**
   ```javascript
   window.addEventListener('aggregationProgress', (e) => {
       const { jobId, percent, message } = e.detail;
       updateProgressBar(jobId, percent, message);
   });
   
   window.addEventListener('aggregationComplete', (e) => {
       const { jobId, period } = e.detail;
       showDownloadButton(jobId, period);
   });
   ```

4. **Download aggregated CSV:**
   ```javascript
   import { downloadAggregatedCSV } from '../services/csv-generator.js';
   
   // Download daily aggregate
   dailyButton.addEventListener('click', () => {
       downloadAggregatedCSV(jobId, 'daily');
   });
   ```

---

## Testing Considerations

### Manual Testing Required

1. **CSV Format:**
   - Verify column headers match spec
   - Check numeric precision (6 sig figs for values)
   - Confirm NaN represented as empty cell
   - Validate UTC timestamps (Z suffix)

2. **Aggregation:**
   - Test daily aggregation with hourly data
   - Test monthly aggregation across month boundaries
   - Verify statistics calculations (mean, median, percentiles)
   - Check NaN handling (>5% threshold)

3. **Large Datasets:**
   - Test with 100+ sites
   - Test with 30+ day ranges
   - Verify Web Worker doesn't block UI
   - Confirm progress reporting works

4. **Edge Cases:**
   - Sites with all NaN values
   - Partial periods (incomplete days/months)
   - Single time step per period
   - Empty aggregation periods

### Unit Tests Required

Create `test/unit/aggregation.test.js`:
```javascript
describe('Aggregation Statistics', () => {
    it('computes mean correctly', () => {
        const values = [1, 2, 3, 4, 5];
        expect(mean(values)).toBe(3);
    });
    
    it('computes median correctly (odd count)', () => {
        const values = [1, 2, 3, 4, 5];
        expect(percentile(values, 50)).toBe(3);
    });
    
    it('computes percentiles correctly', () => {
        const values = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
        expect(percentile(values, 5)).toBeCloseTo(1.45, 2);
        expect(percentile(values, 95)).toBeCloseTo(9.55, 2);
    });
    
    it('handles NaN values correctly', () => {
        const values = [1, NaN, 3, 4, 5];
        const stats = computeStatistics(values, ['mean']);
        expect(stats.mean).toBeCloseTo(3.25, 2); // Excludes NaN
    });
    
    it('returns NaN when >5% missing', () => {
        const values = [1, NaN, NaN, 4, 5];
        const stats = computeStatistics(values, ['mean']);
        expect(isNaN(stats.mean)).toBe(true);
    });
});
```

---

## Known Limitations

1. **Output Timezone:**
   - Spec 06 Section 3.3 indicates output should use UTC (not Brisbane time)
   - CSV generator implemented per latest spec: UTC with Z suffix
   - Metadata indicates "UTC (output), Australia/Brisbane (model)"

2. **Aggregation Computation:**
   - Large datasets (1M+ rows) may take several minutes
   - Progress updates batch by site/variable/depth (not row-by-row)
   - Web Worker memory usage not constrained

3. **CSV Size:**
   - No streaming CSV generation (entire file built in memory)
   - Large outputs (>100MB) may cause browser memory issues
   - Consider implementing streaming in future if needed

---

## Next Steps

1. **Stage 7:** Implement Downloads page UI
   - Job card component with status display
   - Download buttons (native, daily, monthly)
   - Aggregation trigger with progress bar
   - Error display and retry actions

2. **Testing:** Write unit tests for aggregation functions

3. **Documentation:** Update user-facing help text about output formats

---

## Completion Checklist

- [x] CSV generator implemented
- [x] Metadata JSON generator implemented
- [x] Aggregation Web Worker implemented
- [x] Aggregation service implemented
- [x] Progress reporting implemented
- [x] Download triggers implemented
- [x] NaN handling implemented
- [x] Time zone handling implemented
- [x] Numeric precision implemented
- [x] Storage integration complete
- [x] Progress tracker updated
- [ ] UI integration (Stage 7)
- [ ] Unit tests written
- [ ] Manual testing performed

---

**Status:** Stage 6 core functionality complete. Ready for Stage 7 UI integration.
