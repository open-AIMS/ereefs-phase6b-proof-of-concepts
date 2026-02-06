/**
 * Unit tests for OpenDAP service
 */

import { describe, it, expect } from '../test-framework.js';
import { constructOpenDAPUrl } from '../../js/services/opendap.js';

describe('OpenDAP Service', () => {
    
    const mockModel = {
        id: 'test_model',
        opendap: {
            endpoint: 'https://example.com/data/model.nc'
        },
        time: {
            units: 'days since 1990-01-01 00:00:00',
            startDate: '2020-01-01',
            endDate: '2020-12-31'
        },
        depths: {
            values: [-0.5, -1.5, -2.5, -5.0, -10.0],
            dimension: 'k'
        },
        variables: [
            {id: 'temp', name: 'Temperature', depthDependent: true},
            {id: 'salt', name: 'Salinity', depthDependent: true},
            {id: 'eta', name: 'Sea Level', depthDependent: false}
        ]
    };
    
    it('should construct URL with single variable and depth', () => {
        const url = constructOpenDAPUrl({
            model: mockModel,
            startDate: '2020-01-01',
            endDate: '2020-01-01',
            variables: ['temp'],
            depths: [-0.5],
            spatialExtent: {iMin: 100, iMax: 110, jMin: 200, jMax: 210}
        });
        
        expect(url).toContain('https://example.com/data/model.nc.ascii');
        expect(url).toContain('temp[');
        expect(url).toContain('[0]'); // Depth index for -0.5
        expect(url).toContain('[200:210]'); // j range
        expect(url).toContain('[100:110]'); // i range
    });
    
    it('should construct URL with multiple variables', () => {
        const url = constructOpenDAPUrl({
            model: mockModel,
            startDate: '2020-01-01',
            endDate: '2020-01-01',
            variables: ['temp', 'salt'],
            depths: [-0.5],
            spatialExtent: {iMin: 100, iMax: 100, jMin: 200, jMax: 200}
        });
        
        expect(url).toContain('temp[');
        expect(url).toContain('salt[');
    });
    
    it('should construct URL with multiple depths', () => {
        const url = constructOpenDAPUrl({
            model: mockModel,
            startDate: '2020-01-01',
            endDate: '2020-01-01',
            variables: ['temp'],
            depths: [-0.5, -1.5, -2.5],
            spatialExtent: {iMin: 100, iMax: 100, jMin: 200, jMax: 200}
        });
        
        // Should have temp requested 3 times (once per depth)
        const tempCount = (url.match(/temp\[/g) || []).length;
        expect(tempCount).toBe(3);
    });
    
    it('should handle non-depth-dependent variables', () => {
        const url = constructOpenDAPUrl({
            model: mockModel,
            startDate: '2020-01-01',
            endDate: '2020-01-01',
            variables: ['eta'],
            depths: [], // No depths for surface variable
            spatialExtent: {iMin: 100, iMax: 100, jMin: 200, jMax: 200}
        });
        
        expect(url).toContain('eta[');
        // Should not have depth dimension
        const depthIndex = url.indexOf('eta[');
        const brackets = url.substring(depthIndex).match(/\[/g);
        expect(brackets.length).toBe(3); // time, j, i (no depth)
    });
    
    it('should throw error for invalid depth', () => {
        try {
            constructOpenDAPUrl({
                model: mockModel,
                startDate: '2020-01-01',
                endDate: '2020-01-01',
                variables: ['temp'],
                depths: [-999.0], // Invalid depth
                spatialExtent: {iMin: 100, iMax: 100, jMin: 200, jMax: 200}
            });
            throw new Error('Should have thrown error');
        } catch (error) {
            expect(error.message).toContain('Depth');
        }
    });
    
    it('should throw error for invalid variable', () => {
        try {
            constructOpenDAPUrl({
                model: mockModel,
                startDate: '2020-01-01',
                endDate: '2020-01-01',
                variables: ['invalid_var'],
                depths: [-0.5],
                spatialExtent: {iMin: 100, iMax: 100, jMin: 200, jMax: 200}
            });
            throw new Error('Should have thrown error');
        } catch (error) {
            expect(error.message).toContain('Variable');
        }
    });
});
