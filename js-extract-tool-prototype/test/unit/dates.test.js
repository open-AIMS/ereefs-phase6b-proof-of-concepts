/**
 * Unit tests for date/time utilities
 */

import { describe, it, expect } from '../test-framework.js';
import { dateToTimeIndex, toBrisbaneTime, daysBetween, addDays, formatDateISO, isDateInRange } from '../../js/utils/dates.js';

describe('Date Utilities', () => {
    
    it('should convert date to Brisbane time', () => {
        const date = toBrisbaneTime('2020-01-15');
        expect(date.getFullYear()).toBe(2020);
        expect(date.getMonth()).toBe(0); // January = 0
        expect(date.getDate()).toBe(15);
    });
    
    it('should format date as ISO string', () => {
        const date = new Date('2020-01-15T00:00:00+10:00');
        const formatted = formatDateISO(date);
        expect(formatted).toBe('2020-01-15');
    });
    
    it('should calculate days between dates correctly', () => {
        const days = daysBetween('2020-01-01', '2020-01-31');
        expect(days).toBe(31); // Inclusive
    });
    
    it('should add days to a date', () => {
        const newDate = addDays('2020-01-15', 10);
        expect(newDate).toBe('2020-01-25');
    });
    
    it('should calculate time index for hourly model', () => {
        const modelTimeConfig = {
            units: 'hours since 1990-01-01 00:00:00',
            startDate: '1990-01-01',
            endDate: '2024-12-31'
        };
        
        // Test date: 2020-01-15 = 30 years, 14 days after 1990-01-01
        // = (30 * 365.25 * 24) + (14 * 24) hours ≈ 262,980 hours
        const index = dateToTimeIndex('2020-01-15', modelTimeConfig);
        expect(index).toBeGreaterThan(260000);
        expect(index).toBeGreaterThan(0);
    });
    
    it('should calculate time index for daily model', () => {
        const modelTimeConfig = {
            units: 'days since 1990-01-01 00:00:00',
            startDate: '1990-01-01',
            endDate: '2024-12-31'
        };
        
        // 2020-01-15 is approximately 10,971 days after 1990-01-01
        const index = dateToTimeIndex('2020-01-15', modelTimeConfig);
        expect(index).toBeGreaterThan(10000);
    });
    
    it('should validate dates within model range', () => {
        const modelTimeConfig = {
            startDate: '2014-01-01',
            endDate: '2024-12-31'
        };
        
        expect(isDateInRange('2020-01-15', modelTimeConfig)).toBeTruthy();
        expect(isDateInRange('2010-01-15', modelTimeConfig)).toBeFalsy();
        expect(isDateInRange('2025-01-15', modelTimeConfig)).toBeFalsy();
    });
});
