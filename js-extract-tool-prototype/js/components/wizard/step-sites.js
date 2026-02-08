/**
 * Step 1: Sites
 * 
 * Allows users to:
 * - Add sites manually via map click
 * - Import sites from CSV
 * - View and edit site table
 * - Validate sites against GBR4 boundary
 * 
 * Performance optimizations for large datasets:
 * - Uses CircleMarkers (canvas-rendered, consistent appearance)
 * - Implements table pagination (100 sites per page)
 * - Defers validation with loading indicator for large imports
 */

import { getState, setState } from '../../state.js';
import { parseCSV } from '../../utils/csv-parser.js';
import { pointInPolygon } from '../../utils/geometry.js';

let map = null;
let markers = [];
let markerLayer = null;  // Layer group for all markers
let boundaryLayer = null;
let gbr4Boundary = null;

// Performance thresholds
const PAGE_SIZE = 100;  // Sites per page in table
let currentPage = 0;

export function StepSites(container, { onValidationChange }) {
    const element = document.createElement('div');
    element.className = 'step-sites';
    
    element.innerHTML = `
        <h2>Step 1: Select Sites</h2>
        <p class="step-description">
            Add sites by clicking the map or importing a CSV file. 
            Sites must be within the model domain to return data.
        </p>
        
        <div class="sites-layout">
            <div class="map-panel">
                <div class="map-controls">
                    <button id="clear-all-sites" class="btn btn-secondary btn-sm">Clear All</button>
                    <label class="file-input-label btn btn-primary btn-sm">
                        Import CSV
                        <input type="file" accept=".csv" id="csv-import" style="display: none;" />
                    </label>
                    <a href="#" id="download-template" class="btn btn-link btn-sm">Download Template</a>
                </div>
                <div id="sites-map" class="map-container"></div>
            </div>
            
            <div class="sites-panel">
                <h3>Sites (<span id="site-count">0</span>)</h3>
                <div id="pagination-info" class="pagination-info"></div>
                <div class="sites-table-container">
                    <table class="sites-table" id="sites-table">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Latitude</th>
                                <th>Longitude</th>
                                <th>Status</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody id="sites-tbody">
                            <tr class="empty-state">
                                <td colspan="5">No sites added yet. Click the map or import a CSV.</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <div id="pagination-controls" class="pagination-controls"></div>
                <div id="validation-message" class="validation-message"></div>
            </div>
        </div>
    `;
    
    container.appendChild(element);
    
    // Get references
    const mapContainer = element.querySelector('#sites-map');
    const csvInput = element.querySelector('#csv-import');
    const clearButton = element.querySelector('#clear-all-sites');
    const downloadTemplate = element.querySelector('#download-template');
    const tbody = element.querySelector('#sites-tbody');
    const siteCount = element.querySelector('#site-count');
    const validationMessage = element.querySelector('#validation-message');
    const paginationInfo = element.querySelector('#pagination-info');
    const paginationControls = element.querySelector('#pagination-controls');
    
    // Load GBR4 boundary
    loadBoundary();
    
    // Initialize map
    initMap(mapContainer);
    
    // Load existing sites from state
    const wizardState = getState().wizard;
    if (wizardState.sites && wizardState.sites.length > 0) {
        rebuildMarkers();
        rebuildTable();
        updateValidation();
    }
    
    // Event handlers
    csvInput.addEventListener('change', handleCSVImport);
    clearButton.addEventListener('click', handleClearAll);
    downloadTemplate.addEventListener('click', handleDownloadTemplate);
    
    // Functions
    async function loadBoundary() {
        try {
            const response = await fetch('./assets/data/GBR4_boundary.json');
            gbr4Boundary = await response.json();
            
            if (map && boundaryLayer === null) {
                boundaryLayer = L.geoJSON(gbr4Boundary, {
                    style: {
                        color: '#003d5c',
                        weight: 2,
                        fillOpacity: 0.05
                    }
                }).addTo(map);
            }
        } catch (error) {
            console.error('Failed to load GBR4 boundary:', error);
        }
    }
    
    function initMap(container) {
        // Initialize Leaflet map
        map = L.map(container).setView([-18.5, 147], 6);
        
        // Add eAtlas basemap
        L.tileLayer.wms('https://maps.eatlas.org.au/maps/gwc/service/wms', {
            layers: 'ea-be:World_Bright-Earth-e-Atlas-basemap',
            format: 'image/jpeg',
            transparent: false,
            version: '1.1.1',
            tiled: true,
            attribution: '© eAtlas'
        }).addTo(map);
        
        // Add boundary if loaded
        if (gbr4Boundary && boundaryLayer === null) {
            boundaryLayer = L.geoJSON(gbr4Boundary, {
                style: {
                    color: '#003d5c',
                    weight: 2,
                    fillOpacity: 0.05
                }
            }).addTo(map);
        }
        
        // Handle map clicks
        map.on('click', handleMapClick);
    }
    
    function handleMapClick(e) {
        const lat = e.latlng.lat;
        const lon = e.latlng.lng;
        
        // Prompt for site name
        const name = prompt('Enter site name:', `Site ${markers.length + 1}`);
        if (!name) return;
        
        // Add site
        addSite({ name, lat, lon });
    }
    
    function addSite(site) {
        // Check if already exists
        const sites = getState().wizard.sites;
        const exists = sites.some(s => s.name === site.name && s.lat === site.lat && s.lon === site.lon);
        if (exists) {
            alert('Site already exists');
            return;
        }
        
        // Add to state
        sites.push(site);
        setState('wizard.sites', sites);
        setState('wizard.siteHash', computeSiteHash(sites));
        
        // Rebuild all markers (handles switching between marker types)
        rebuildMarkers();
        
        // Rebuild table (will show last page with new site)
        currentPage = Math.floor(sites.length / PAGE_SIZE);
        rebuildTable();
        
        // Update validation
        updateValidation();
    }
    
    /**
     * Add a marker to the map
     * Uses CircleMarkers for consistent appearance and good performance
     */
    function addMarker(site) {
        const marker = L.circleMarker([site.lat, site.lon], {
            radius: 6,
            fillColor: '#003d5c',
            color: '#ffffff',
            weight: 1,
            opacity: 1,
            fillOpacity: 0.8
        });
        
        marker.bindPopup(`<strong>${escapeHtml(site.name)}</strong><br>${site.lat.toFixed(4)}, ${site.lon.toFixed(4)}`);
        marker.siteData = site;
        markers.push(marker);
        
        return marker;
    }
    
    /**
     * Rebuild all markers on the map
     * Called when sites change significantly (import, clear)
     */
    function rebuildMarkers() {
        // Remove existing marker layer
        if (markerLayer) {
            map.removeLayer(markerLayer);
        }
        markers = [];
        
        const sites = getState().wizard.sites;
        
        // Create layer group for all markers
        markerLayer = L.featureGroup();
        
        // Add all markers
        sites.forEach(site => {
            const marker = addMarker(site);
            markerLayer.addLayer(marker);
        });
        
        markerLayer.addTo(map);
        
        // Fit map to markers if we have any
        // maxZoom: 12 prevents excessive zoom for single points
        // (Grid resolution is 1-4 km; higher zoom levels are unnecessary)
        if (sites.length > 0) {
            try {
                map.fitBounds(markerLayer.getBounds(), { padding: [20, 20], maxZoom: 12 });
            } catch (e) {
                // Bounds may be invalid if all points are identical
            }
        }
    }
    
    function addSiteToTable(site, rowIndex) {
        // Remove empty state
        const emptyRow = tbody.querySelector('.empty-state');
        if (emptyRow) {
            emptyRow.remove();
        }
        
        // Validate against boundary
        let isInside = false;
        if (gbr4Boundary) {
            isInside = isPointInBoundary(site.lat, site.lon);
        }
        
        const displayIndex = rowIndex !== undefined ? rowIndex + 1 : '';
        
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><span class="row-index">${displayIndex}.</span> ${escapeHtml(site.name)}</td>
            <td>${site.lat.toFixed(4)}</td>
            <td>${site.lon.toFixed(4)}</td>
            <td class="status-cell">
                <span class="status-badge ${isInside ? 'status-ok' : 'status-warning'}">
                    ${isInside ? 'OK' : 'Outside GBR4'}
                </span>
            </td>
            <td>
                <button class="btn-icon btn-remove" data-name="${escapeHtml(site.name)}" 
                        data-lat="${site.lat}" data-lon="${site.lon}" title="Remove site">
                    ×
                </button>
            </td>
        `;
        
        // Attach remove handler
        const removeBtn = row.querySelector('.btn-remove');
        removeBtn.addEventListener('click', () => removeSite(site));
        
        tbody.appendChild(row);
        
        // Update count
        updateSiteCount();
    }
    
    function removeSite(site) {
        // Remove from state
        const sites = getState().wizard.sites.filter(s => 
            !(s.name === site.name && s.lat === site.lat && s.lon === site.lon)
        );
        setState('wizard.sites', sites);
        setState('wizard.siteHash', computeSiteHash(sites));
        
        // Rebuild markers (handles switching between marker types)
        rebuildMarkers();
        
        // Adjust current page if needed
        const maxPage = Math.max(0, Math.ceil(sites.length / PAGE_SIZE) - 1);
        if (currentPage > maxPage) {
            currentPage = maxPage;
        }
        
        // Rebuild table
        rebuildTable();
        
        // Update validation
        updateValidation();
    }
    
    function handleClearAll() {
        if (!confirm('Remove all sites?')) return;
        
        // Clear state
        setState('wizard.sites', []);
        setState('wizard.siteHash', '');
        
        // Clear markers
        if (markerLayer) {
            map.removeLayer(markerLayer);
            markerLayer = null;
        }
        markers = [];
        
        // Reset pagination
        currentPage = 0;
        
        // Rebuild table
        rebuildTable();
        
        // Update validation
        updateValidation();
    }
    
    async function handleCSVImport(e) {
        const file = e.target.files[0];
        if (!file) return;
        
        try {
            const text = await file.text();
            const result = parseCSV(text);
            
            // Show warnings if any
            if (result.warnings && result.warnings.length > 0) {
                console.warn('CSV import warnings:', result.warnings);
            }
            
            // Update state with new sites
            setState('wizard.sites', result.sites);
            setState('wizard.siteHash', computeSiteHash(result.sites));
            
            // Reset pagination to first page
            currentPage = 0;
            
            // Rebuild markers and table
            rebuildMarkers();
            rebuildTable();
            updateValidation();
            
            // Show warnings if any (success is indicated by map/table updates)
            if (result.warnings && result.warnings.length > 0) {
                alert(`Imported ${result.sites.length} sites with warnings:\n${result.warnings.slice(0, 5).join('\n')}${result.warnings.length > 5 ? '\n...' : ''}`);
            }
            
        } catch (error) {
            console.error('CSV import error:', error);
            alert(`CSV import failed:\n${error.message}`);
        } finally {
            // Clear input
            csvInput.value = '';
        }
    }
    
    function handleDownloadTemplate(e) {
        e.preventDefault();
        
        const csv = 'name,latitude,longitude\nExample Site 1,-18.15,147.48\nExample Site 2,-19.16,146.89\n';
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'sites_template.csv';
        a.click();
        URL.revokeObjectURL(url);
    }
    
    function rebuildTable() {
        tbody.innerHTML = '';
        
        const sites = getState().wizard.sites;
        if (sites.length === 0) {
            tbody.innerHTML = '<tr class="empty-state"><td colspan="5">No sites added yet. Click the map or import a CSV.</td></tr>';
            paginationInfo.innerHTML = '';
            paginationControls.innerHTML = '';
            updateSiteCount();
            return;
        }
        
        // Calculate pagination
        const totalPages = Math.ceil(sites.length / PAGE_SIZE);
        const startIndex = currentPage * PAGE_SIZE;
        const endIndex = Math.min(startIndex + PAGE_SIZE, sites.length);
        const pageSites = sites.slice(startIndex, endIndex);
        
        // Add sites for current page
        pageSites.forEach((site, i) => {
            addSiteToTable(site, startIndex + i);
        });
        
        // Update pagination info
        if (sites.length > PAGE_SIZE) {
            paginationInfo.innerHTML = `Showing ${startIndex + 1}-${endIndex} of ${sites.length} sites`;
            paginationInfo.style.display = 'block';
            
            // Build pagination controls
            let paginationHtml = '<div class="pagination-buttons">';
            
            // Previous button
            paginationHtml += `<button class="btn btn-sm btn-secondary" id="page-prev" ${currentPage === 0 ? 'disabled' : ''}>← Previous</button>`;
            
            // Page numbers (show first, current area, and last)
            paginationHtml += '<span class="page-numbers">';
            
            // First page
            if (currentPage > 2) {
                paginationHtml += `<button class="btn btn-sm page-num" data-page="0">1</button>`;
                if (currentPage > 3) {
                    paginationHtml += '<span class="page-ellipsis">...</span>';
                }
            }
            
            // Pages around current
            for (let i = Math.max(0, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++) {
                const isActive = i === currentPage ? 'active' : '';
                paginationHtml += `<button class="btn btn-sm page-num ${isActive}" data-page="${i}">${i + 1}</button>`;
            }
            
            // Last page
            if (currentPage < totalPages - 3) {
                if (currentPage < totalPages - 4) {
                    paginationHtml += '<span class="page-ellipsis">...</span>';
                }
                paginationHtml += `<button class="btn btn-sm page-num" data-page="${totalPages - 1}">${totalPages}</button>`;
            }
            
            paginationHtml += '</span>';
            
            // Next button
            paginationHtml += `<button class="btn btn-sm btn-secondary" id="page-next" ${currentPage >= totalPages - 1 ? 'disabled' : ''}>Next →</button>`;
            
            paginationHtml += '</div>';
            paginationControls.innerHTML = paginationHtml;
            paginationControls.style.display = 'block';
            
            // Attach pagination event handlers
            const prevBtn = paginationControls.querySelector('#page-prev');
            const nextBtn = paginationControls.querySelector('#page-next');
            const pageNums = paginationControls.querySelectorAll('.page-num');
            
            prevBtn?.addEventListener('click', () => {
                if (currentPage > 0) {
                    currentPage--;
                    rebuildTable();
                }
            });
            
            nextBtn?.addEventListener('click', () => {
                if (currentPage < totalPages - 1) {
                    currentPage++;
                    rebuildTable();
                }
            });
            
            pageNums.forEach(btn => {
                btn.addEventListener('click', () => {
                    currentPage = parseInt(btn.dataset.page);
                    rebuildTable();
                });
            });
        } else {
            paginationInfo.style.display = 'none';
            paginationControls.style.display = 'none';
        }
        
        updateSiteCount();
    }
    
    function updateSiteCount() {
        const sites = getState().wizard.sites;
        siteCount.textContent = sites.length;
    }
    
    function updateValidation() {
        const sites = getState().wizard.sites;
        
        if (sites.length === 0) {
            validationMessage.innerHTML = '<span class="warning">⚠ Please add at least one site</span>';
            validationMessage.className = 'validation-message warning';
            onValidationChange(false);
            return;
        }
        
        if (sites.length > 10000) {
            validationMessage.innerHTML = '<span class="error">⚠ Maximum 10,000 sites allowed</span>';
            validationMessage.className = 'validation-message error';
            onValidationChange(false);
            return;
        }
        
        // For large datasets, defer validation and show progress
        if (sites.length > 200 && gbr4Boundary) {
            validationMessage.innerHTML = '<span class="info">⏳ Validating sites...</span>';
            validationMessage.className = 'validation-message info';
            
            // Defer validation to allow UI to update
            setTimeout(() => {
                performValidation(sites);
            }, 50);
        } else {
            performValidation(sites);
        }
    }
    
    function performValidation(sites) {
        // Count sites outside GBR4
        let outsideCount = 0;
        if (gbr4Boundary) {
            outsideCount = sites.filter(site => {
                return !isPointInBoundary(site.lat, site.lon);
            }).length;
        }
        
        if (outsideCount > 0) {
            validationMessage.innerHTML = `<span class="info">ℹ ${outsideCount} site(s) are outside the maximum model domain and may not return data</span>`;
            validationMessage.className = 'validation-message info';
        } else {
            validationMessage.innerHTML = '<span class="success">✓ All sites are within model domain</span>';
            validationMessage.className = 'validation-message success';
        }
        
        onValidationChange(true);
    }
    
    /**
     * Check if a point is inside the GBR4 boundary
     * Handles FeatureCollection with MultiPolygon geometries
     */
    function isPointInBoundary(lat, lon) {
        if (!gbr4Boundary) {
            return true; // If no boundary loaded, assume inside
        }
        
        // Handle FeatureCollection
        if (gbr4Boundary.type === 'FeatureCollection') {
            // Check if point is in any feature
            for (const feature of gbr4Boundary.features) {
                if (isPointInFeature(lat, lon, feature)) {
                    return true;
                }
            }
            return false;
        }
        
        // Handle single Feature
        if (gbr4Boundary.type === 'Feature') {
            return isPointInFeature(lat, lon, gbr4Boundary);
        }
        
        return true; // Unknown format, assume inside
    }
    
    /**
     * Check if a point is inside a GeoJSON feature
     */
    function isPointInFeature(lat, lon, feature) {
        if (!feature.geometry) {
            return false;
        }
        
        const geom = feature.geometry;
        
        // Handle MultiPolygon
        if (geom.type === 'MultiPolygon') {
            for (const polygon of geom.coordinates) {
                // Each polygon is an array of rings (first is outer, rest are holes)
                // We only check the outer ring (index 0)
                if (pointInPolygon(lat, lon, polygon[0])) {
                    return true;
                }
            }
            return false;
        }
        
        // Handle Polygon
        if (geom.type === 'Polygon') {
            // First ring is the outer boundary
            return pointInPolygon(lat, lon, geom.coordinates[0]);
        }
        
        return false;
    }
    
    /**
     * Compute a simple hash of the sites array to detect changes
     * This allows Step 2 to know when sites have been modified
     */
    function computeSiteHash(sites) {
        // Create a simple hash from site count and coordinates
        if (!sites || sites.length === 0) return '';
        return sites.map(s => `${s.name}|${s.lat}|${s.lon}`).join(';');
    }
    
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    return element;
}
