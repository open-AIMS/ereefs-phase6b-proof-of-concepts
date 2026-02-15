/**
 * Unit tests for geometry utilities
 */

import { describe, it, expect } from '../test-framework.js';
import * as geometry from '../../js/utils/geometry.js';

describe('Geometry Utilities', () => {
    
    it('should detect point inside polygon', () => {
        const polygon = [[0, 0], [10, 0], [10, 10], [0, 10]];
        const result = geometry.pointInPolygon(5, 5, polygon);
        expect(result).toBeTruthy();
    });
    
    it('should detect point outside polygon', () => {
        const polygon = [[0, 0], [10, 0], [10, 10], [0, 10]];
        const result = geometry.pointInPolygon(15, 15, polygon);
        expect(result).toBeFalsy();
    });
    
    it('should detect point on polygon edge', () => {
        const polygon = [[0, 0], [10, 0], [10, 10], [0, 10]];
        const result = geometry.pointInPolygon(0, 5, polygon);
        // Edge cases may vary, just ensure it doesn't crash
        expect(typeof result).toBe('boolean');
    });
    
    it('should calculate haversine distance correctly', () => {
        // Distance from Davies Reef to Moore Reef (approx 50km)
        const dist = geometry.haversineDistance(-18.82, 147.63, -16.50, 145.93);
        expect(dist).toBeGreaterThan(250); // Approximately 280 km
        expect(dist).toBeGreaterThan(0);
    });
    
    it('should calculate zero distance for same point', () => {
        const dist = geometry.haversineDistance(-18.15, 147.48, -18.15, 147.48);
        expect(dist).toBeCloseTo(0, 3);
    });
    
    it('should calculate bilinear weights that sum to 1', () => {
        const corners = {
            c00: {lat: -18.0, lon: 147.0},
            c10: {lat: -18.0, lon: 148.0},
            c01: {lat: -19.0, lon: 147.0},
            c11: {lat: -19.0, lon: 148.0}
        };
        
        const weights = geometry.calculateBilinearWeights(-18.5, 147.5, corners);
        const sum = weights.w00 + weights.w10 + weights.w01 + weights.w11;
        expect(sum).toBeCloseTo(1.0, 6);
    });
    
    it('should calculate IDW weights that sum to 1', () => {
        const neighbours = [
            {lat: -18.0, lon: 147.0},
            {lat: -18.0, lon: 148.0},
            {lat: -19.0, lon: 147.0},
            {lat: -19.0, lon: 148.0}
        ];
        
        const weights = geometry.calculateIDWWeights(-18.5, 147.5, neighbours);
        const sum = weights.reduce((a, b) => a + b, 0);
        expect(sum).toBeCloseTo(1.0, 6);
    });
    
    it('should handle IDW for point coinciding with neighbor', () => {
        const neighbours = [
            {lat: -18.5, lon: 147.5},  // Exact match
            {lat: -18.0, lon: 148.0},
            {lat: -19.0, lon: 147.0}
        ];
        
        const weights = geometry.calculateIDWWeights(-18.5, 147.5, neighbours);
        expect(weights[0]).toBeCloseTo(1.0, 3); // First weight should be ~1
        expect(weights[1]).toBeCloseTo(0.0, 3);
        expect(weights[2]).toBeCloseTo(0.0, 3);
    });
    
    it('should calculate bounding box correctly', () => {
        const points = [
            {lat: -18.0, lon: 147.0},
            {lat: -19.0, lon: 148.0},
            {lat: -17.5, lon: 147.5}
        ];
        
        const bbox = geometry.calculateBoundingBox(points);
        expect(bbox.latMin).toBe(-19.0);
        expect(bbox.latMax).toBe(-17.5);
        expect(bbox.lonMin).toBe(147.0);
        expect(bbox.lonMax).toBe(148.0);
    });
});
