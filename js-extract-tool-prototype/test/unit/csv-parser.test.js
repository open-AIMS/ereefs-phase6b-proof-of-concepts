/**
 * Unit tests for CSV parser
 */
import { describe, it, expect } from '../test-framework.js';import { parseCSV, sitesToCSV } from '../../js/utils/csv-parser.js';

describe('CSV Parser', () => {
    
    it('should parse valid CSV with standard headers', () => {
        const csv = `name,latitude,longitude
Site 1,-18.15,147.48
Site 2,-19.16,146.89`;
        
        const result = parseCSV(csv);
        expect(result.sites.length).toBe(2);
        expect(result.sites[0].name).toBe('Site 1');
        expect(result.sites[0].lat).toBe(-18.15);
        expect(result.sites[0].lon).toBe(147.48);
    });
    
    it('should handle alternative column names', () => {
        const csv = `site,lat,lon
Reef A,-18.15,147.48`;
        
        const result = parseCSV(csv);
        expect(result.sites.length).toBe(1);
        expect(result.sites[0].name).toBe('Reef A');
    });
    
    it('should handle quoted fields with commas', () => {
        const csv = `name,latitude,longitude
"Site with, comma",-18.15,147.48`;
        
        const result = parseCSV(csv);
        expect(result.sites.length).toBe(1);
        expect(result.sites[0].name).toBe('Site with, comma');
    });
    
    it('should validate latitude range', () => {
        const csv = `name,latitude,longitude
Invalid Site,-95.0,147.48`;
        
        try {
            const result = parseCSV(csv);
            // If no error, check warnings
            expect(result.warnings.length).toBeGreaterThan(0);
        } catch (error) {
            expect(error.message).toContain('Latitude');
        }
    });
    
    it('should validate longitude range', () => {
        const csv = `name,latitude,longitude
Invalid Site,-18.15,200.0`;
        
        try {
            const result = parseCSV(csv);
            expect(result.warnings.length).toBeGreaterThan(0);
        } catch (error) {
            expect(error.message).toContain('Longitude');
        }
    });
    
    it('should reject CSV without required columns', () => {
        const csv = `name,value
Site 1,100`;
        
        try {
            parseCSV(csv);
            throw new Error('Should have thrown error');
        } catch (error) {
            expect(error.message).toContain('Missing required columns');
        }
    });
    
    it('should skip empty lines', () => {
        const csv = `name,latitude,longitude
Site 1,-18.15,147.48

Site 2,-19.16,146.89`;
        
        const result = parseCSV(csv);
        expect(result.sites.length).toBe(2);
    });
    
    it('should convert sites back to CSV', () => {
        const sites = [
            {name: 'Site 1', lat: -18.15, lon: 147.48},
            {name: 'Site 2', lat: -19.16, lon: 146.89}
        ];
        
        const csv = sitesToCSV(sites);
        expect(csv).toContain('name,latitude,longitude');
        expect(csv).toContain('Site 1,-18.15,147.48');
    });
});
