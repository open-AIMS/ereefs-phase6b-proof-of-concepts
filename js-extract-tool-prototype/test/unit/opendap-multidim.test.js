/**
 * Unit tests for Multi-Dimensional OpenDAP Parsing
 * 
 * These tests validate that the OpenDAP parser correctly handles
 * all use cases needed for Stage 5 data extraction:
 * - Multiple variables
 * - Multiple time steps
 * - Multiple depths
 * - Spatial clusters (bounding boxes)
 * - 4D data reconstruction
 */

import { parseASCIIResponse, reconstructMultiDimensionalArray } from '../../js/services/opendap.js';

describe('OpenDAP Multi-Dimensional Parsing', () => {
    
    // ========================================================================
    // Use Case 1: Single site, single variable, time range
    // Example: temp[0:23][0][300][400] (24 hours, 1 depth, 1 location)
    // ========================================================================
    
    it('Use Case 1: Single site, single variable, time series', () => {
        const mockResponse = `Dataset {
  Grid {
    Array:
      Float32 temp[time = 24][k = 1][j = 1][i = 1];
    Maps:
      Float64 time[time = 24];
      Float32 zc[k = 1];
      Float32 latitude[j = 1];
      Float32 longitude[i = 1];
  } temp;
} model.nc;
---------------------------------------------
temp.temp[24][1][1][1]
[0][0][0], 25.432
[1][0][0], 25.401
[2][0][0], 25.389
[3][0][0], 25.356
[4][0][0], 25.323
[5][0][0], 25.298
[6][0][0], 25.287
[7][0][0], 25.276
[8][0][0], 25.265
[9][0][0], 25.254
[10][0][0], 25.243
[11][0][0], 25.232
[12][0][0], 25.221
[13][0][0], 25.210
[14][0][0], 25.199
[15][0][0], 25.188
[16][0][0], 25.177
[17][0][0], 25.166
[18][0][0], 25.155
[19][0][0], 25.144
[20][0][0], 25.133
[21][0][0], 25.122
[22][0][0], 25.111
[23][0][0], 25.100`;
        
        const parsed = parseASCIIResponse(mockResponse, {});
        
        expect(parsed.temp).toBeDefined();
        expect(parsed.temp.dimensions).toEqual([24, 1, 1, 1]);
        expect(parsed.temp.data.length).toBe(24); // 24 time steps
        expect(parsed.temp.data[0].indices).toEqual([0, 0, 0]);
        expect(parsed.temp.data[0].values).toEqual([25.432]);
        expect(parsed.temp.data[23].indices).toEqual([23, 0, 0]);
        expect(parsed.temp.data[23].values).toEqual([25.100]);
        
        // Reconstruct multi-dimensional array
        const tempData = reconstructMultiDimensionalArray(parsed.temp);
        expect(tempData[0][0][0][0]).toBe(25.432); // time=0, depth=0, j=0, i=0
        expect(tempData[23][0][0][0]).toBe(25.100); // time=23, depth=0, j=0, i=0
    });
    
    // ========================================================================
    // Use Case 2: Single site, single variable, multiple depths
    // Example: temp[0:23][0:1][300][400] (24 hours, 2 depths, 1 location)
    // ========================================================================
    
    it('Use Case 2: Single site, single variable, multiple depths', () => {
        const mockResponse = `Dataset {
  Grid {
    Array:
      Float32 temp[time = 6][k = 2][j = 1][i = 1];
  } temp;
} model.nc;
---------------------------------------------
temp.temp[6][2][1][1]
[0][0][0], 25.43
[0][1][0], 24.12
[1][0][0], 25.41
[1][1][0], 24.10
[2][0][0], 25.39
[2][1][0], 24.08
[3][0][0], 25.37
[3][1][0], 24.06
[4][0][0], 25.35
[4][1][0], 24.04
[5][0][0], 25.33
[5][1][0], 24.02`;
        
        const parsed = parseASCIIResponse(mockResponse, {});
        
        expect(parsed.temp.dimensions).toEqual([6, 2, 1, 1]);
        expect(parsed.temp.data.length).toBe(12); // 6 time steps × 2 depths
        
        const tempData = reconstructMultiDimensionalArray(parsed.temp);
        
        // Verify depth structure
        expect(tempData[0][0][0][0]).toBe(25.43); // time=0, depth=0
        expect(tempData[0][1][0][0]).toBe(24.12); // time=0, depth=1
        expect(tempData[5][0][0][0]).toBe(25.33); // time=5, depth=0
        expect(tempData[5][1][0][0]).toBe(24.02); // time=5, depth=1
    });
    
    // ========================================================================
    // Use Case 3: Spatial cluster (bounding box with multiple cells)
    // Example: temp[0:5][0][300:302][400:403] (6 hours, 1 depth, 3x4 grid)
    // ========================================================================
    
    it('Use Case 3: Spatial cluster with bounding box', () => {
        const mockResponse = `Dataset {
  Grid {
    Array:
      Float32 temp[time = 3][k = 1][j = 2][i = 3];
  } temp;
} model.nc;
---------------------------------------------
temp.temp[3][1][2][3]
[0][0][0], 25.1, 25.2, 25.3
[0][0][1], 25.4, 25.5, 25.6
[1][0][0], 24.8, 24.9, 25.0
[1][0][1], 25.1, 25.2, 25.3
[2][0][0], 24.5, 24.6, 24.7
[2][0][1], 24.8, 24.9, 25.0`;
        
        const parsed = parseASCIIResponse(mockResponse, {});
        
        expect(parsed.temp.dimensions).toEqual([3, 1, 2, 3]);
        expect(parsed.temp.data.length).toBe(6); // 3 time × 1 depth × 2 j
        
        const tempData = reconstructMultiDimensionalArray(parsed.temp);
        
        // Verify spatial structure
        expect(tempData[0][0][0][0]).toBe(25.1); // time=0, depth=0, j=0, i=0
        expect(tempData[0][0][0][2]).toBe(25.3); // time=0, depth=0, j=0, i=2
        expect(tempData[0][0][1][0]).toBe(25.4); // time=0, depth=0, j=1, i=0
        expect(tempData[2][0][1][2]).toBe(25.0); // time=2, depth=0, j=1, i=2
    });
    
    // ========================================================================
    // Use Case 4: Multiple variables in single response
    // Example: temp[0:5][0][300][400], salt[0:5][0][300][400]
    // ========================================================================
    
    it('Use Case 4: Multiple variables in single response', () => {
        const mockResponse = `Dataset {
  Grid {
    Array:
      Float32 temp[time = 3][k = 1][j = 1][i = 1];
  } temp;
  Grid {
    Array:
      Float32 salt[time = 3][k = 1][j = 1][i = 1];
  } salt;
} model.nc;
---------------------------------------------
temp.temp[3][1][1][1]
[0][0][0], 25.4
[1][0][0], 25.3
[2][0][0], 25.2
salt.salt[3][1][1][1]
[0][0][0], 35.1
[1][0][0], 35.2
[2][0][0], 35.3`;
        
        const parsed = parseASCIIResponse(mockResponse, {});
        
        // Both variables should be present
        expect(parsed.temp).toBeDefined();
        expect(parsed.salt).toBeDefined();
        
        // Verify temp
        expect(parsed.temp.dimensions).toEqual([3, 1, 1, 1]);
        expect(parsed.temp.data.length).toBe(3);
        
        // Verify salt
        expect(parsed.salt.dimensions).toEqual([3, 1, 1, 1]);
        expect(parsed.salt.data.length).toBe(3);
        
        // Reconstruct both
        const tempData = reconstructMultiDimensionalArray(parsed.temp);
        const saltData = reconstructMultiDimensionalArray(parsed.salt);
        
        expect(tempData[0][0][0][0]).toBe(25.4);
        expect(tempData[2][0][0][0]).toBe(25.2);
        expect(saltData[0][0][0][0]).toBe(35.1);
        expect(saltData[2][0][0][0]).toBe(35.3);
    });
    
    // ========================================================================
    // Use Case 5: Full complexity - multiple vars, depths, time, spatial cluster
    // Example: temp[0:23][0:2][300:301][400:402], salt[0:23][0:2][300:301][400:402]
    // ========================================================================
    
    it('Use Case 5: Full complexity scenario', () => {
        const mockResponse = `Dataset {
  Grid {
    Array:
      Float32 temp[time = 2][k = 2][j = 2][i = 2];
  } temp;
  Grid {
    Array:
      Float32 salt[time = 2][k = 2][j = 2][i = 2];
  } salt;
} model.nc;
---------------------------------------------
temp.temp[2][2][2][2]
[0][0][0], 25.1, 25.2
[0][0][1], 25.3, 25.4
[0][1][0], 24.1, 24.2
[0][1][1], 24.3, 24.4
[1][0][0], 25.5, 25.6
[1][0][1], 25.7, 25.8
[1][1][0], 24.5, 24.6
[1][1][1], 24.7, 24.8
salt.salt[2][2][2][2]
[0][0][0], 35.1, 35.2
[0][0][1], 35.3, 35.4
[0][1][0], 34.1, 34.2
[0][1][1], 34.3, 34.4
[1][0][0], 35.5, 35.6
[1][0][1], 35.7, 35.8
[1][1][0], 34.5, 34.6
[1][1][1], 34.7, 34.8`;
        
        const parsed = parseASCIIResponse(mockResponse, {});
        
        expect(parsed.temp.dimensions).toEqual([2, 2, 2, 2]);
        expect(parsed.salt.dimensions).toEqual([2, 2, 2, 2]);
        
        // Should have 2 time × 2 depths × 2 j = 8 lines per variable
        expect(parsed.temp.data.length).toBe(8);
        expect(parsed.salt.data.length).toBe(8);
        
        const tempData = reconstructMultiDimensionalArray(parsed.temp);
        const saltData = reconstructMultiDimensionalArray(parsed.salt);
        
        // Verify corner cases
        expect(tempData[0][0][0][0]).toBe(25.1); // time=0, depth=0, j=0, i=0
        expect(tempData[0][0][0][1]).toBe(25.2); // time=0, depth=0, j=0, i=1
        expect(tempData[0][1][0][0]).toBe(24.1); // time=0, depth=1, j=0, i=0
        expect(tempData[1][1][1][1]).toBe(24.8); // time=1, depth=1, j=1, i=1
        
        expect(saltData[0][0][0][0]).toBe(35.1); // time=0, depth=0, j=0, i=0
        expect(saltData[1][1][1][1]).toBe(34.8); // time=1, depth=1, j=1, i=1
    });
    
    // ========================================================================
    // Use Case 6: NaN value handling
    // ========================================================================
    
    it('Use Case 6: NaN value handling', () => {
        const mockResponse = `Dataset {
  Grid {
    Array:
      Float32 temp[time = 3][k = 1][j = 1][i = 2];
  } temp;
} model.nc;
---------------------------------------------
temp.temp[3][1][1][2]
[0][0][0], 25.4, NaN
[1][0][0], NaN, 25.2
[2][0][0], -99.0, 25.1`;
        
        const parsed = parseASCIIResponse(mockResponse, {});
        const tempData = reconstructMultiDimensionalArray(parsed.temp);
        
        expect(tempData[0][0][0][0]).toBe(25.4);
        expect(isNaN(tempData[0][0][0][1])).toBe(true); // NaN
        expect(isNaN(tempData[1][0][0][0])).toBe(true); // NaN
        expect(tempData[1][0][0][1]).toBe(25.2);
        expect(isNaN(tempData[2][0][0][0])).toBe(true); // -99.0 should be NaN
        expect(tempData[2][0][0][1]).toBe(25.1);
    });
    
    // ========================================================================
    // Use Case 7: Non-depth-dependent variable (3D, no depth dimension)
    // Example: eta[0:23][300][400] (sea level has no depth)
    // ========================================================================
    
    it('Use Case 7: Non-depth-dependent variable (3D data)', () => {
        const mockResponse = `Dataset {
  Grid {
    Array:
      Float32 eta[time = 4][j = 1][i = 2];
  } eta;
} model.nc;
---------------------------------------------
eta.eta[4][1][2]
[0][0], 0.15, 0.16
[1][0], 0.17, 0.18
[2][0], 0.19, 0.20
[3][0], 0.21, 0.22`;
        
        const parsed = parseASCIIResponse(mockResponse, {});
        
        expect(parsed.eta.dimensions).toEqual([4, 1, 2]);
        expect(parsed.eta.data.length).toBe(4);
        
        const etaData = reconstructMultiDimensionalArray(parsed.eta);
        
        // 3D structure: [time][j][i]
        expect(etaData[0][0][0]).toBe(0.15);
        expect(etaData[0][0][1]).toBe(0.16);
        expect(etaData[3][0][0]).toBe(0.21);
        expect(etaData[3][0][1]).toBe(0.22);
    });
});


describe('Data Transformation for Chunk Storage', () => {
    
    // ========================================================================
    // Critical Test: Verify we can transform 4D OpenDAP data into the
    // chunk storage format specified in 05-storage-recovery.md
    // ========================================================================
    
    it('should transform 4D parsed data into chunk storage format', () => {
        // Mock scenario: 2 sites, 1 variable, 2 depths, 3 time steps
        // Sites: "Site 1" at (j=0, i=0), "Site 2" at (j=0, i=1)
        const mockResponse = `Dataset {
  Grid {
    Array:
      Float32 temp[time = 3][k = 2][j = 1][i = 2];
  } temp;
} model.nc;
---------------------------------------------
temp.temp[3][2][1][2]
[0][0][0], 25.43, 25.56
[0][1][0], 24.12, 24.23
[1][0][0], 25.40, 25.54
[1][1][0], 24.09, 24.21
[2][0][0], 25.38, 25.51
[2][1][0], 24.07, 24.19`;
        
        const parsed = parseASCIIResponse(mockResponse, {});
        const tempData = reconstructMultiDimensionalArray(parsed.temp);
        
        // Define sites and depths
        const sites = [
            { name: 'Site 1', i: 0, j: 0 },
            { name: 'Site 2', i: 1, j: 0 }
        ];
        const depths = ['-9.0', '-13.0']; // String keys as per spec
        const timestamps = ['2020-01-01T00:00:00', '2020-01-01T01:00:00', '2020-01-01T02:00:00'];
        
        // Transform to chunk storage format
        const chunkData = {
            temp: {}
        };
        
        for (let d = 0; d < depths.length; d++) {
            chunkData.temp[depths[d]] = {};
            
            for (const site of sites) {
                const timeSeries = [];
                for (let t = 0; t < timestamps.length; t++) {
                    timeSeries.push(tempData[t][d][site.j][site.i]);
                }
                chunkData.temp[depths[d]][site.name] = timeSeries;
            }
        }
        
        // Verify structure matches spec
        expect(chunkData.temp['-9.0']['Site 1']).toEqual([25.43, 25.40, 25.38]);
        expect(chunkData.temp['-9.0']['Site 2']).toEqual([25.56, 25.54, 25.51]);
        expect(chunkData.temp['-13.0']['Site 1']).toEqual([24.12, 24.09, 24.07]);
        expect(chunkData.temp['-13.0']['Site 2']).toEqual([24.23, 24.21, 24.19]);
    });
});
