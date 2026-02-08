/**
 * Step 4: Review & Submit
 * 
 * Displays:
 * - Site validation results on a map with color-coded markers
 * - Paginated site table with status
 * - Summary of all selections
 * - Download time estimate
 * - Submit button
 * 
 * Validation happens here (not in Step 2) to provide full context.
 */

import { getState, setState } from '../../state.js';
import { GridLookup, fetchGridData } from '../../services/grid-lookup.js';

// ============================================================================
// DEBUG CONFIGURATION
// Set to true to show grid cells that will be downloaded on the map.
// This helps debug off-by-one errors and verify correct cell selection.
// Set to false before production release.
// ============================================================================
const DEBUG_SHOW_GRID_CELLS = true;

// Cache for grid data by model ID (session-scoped)
const gridCache = new Map();

// Pagination constants
const PAGE_SIZE = 100;

export function StepReview(container, { onSubmit }) {
    const element = document.createElement('div');
    element.className = 'step-review';
    
    const wizardState = getState().wizard;
    
    // Track validation state
    let isValidating = false;
    let validationResults = null;
    let currentPage = 0;
    let map = null;
    let markerLayer = null;
    let boundaryLayer = null;
    let gridCellLayer = null;  // DEBUG: Layer for grid cell preview dots
    let cachedGridData = null; // DEBUG: Cached grid data for cell visualization
    
    element.innerHTML = `
        <h2>Step 4: Review & Submit</h2>
        <p class="step-description">
            Review your extraction configuration. Sites are being validated against the model grid.
        </p>
        
        <div class="review-sections">
            <!-- Sites Section with Map and Table -->
            <div class="review-section sites-section">
                <h3>Sites</h3>
                
                <!-- Validation Progress -->
                <div id="validation-progress" class="validation-progress">
                    <div class="progress-message">
                        <span class="spinner-inline"></span>
                        <span id="progress-text">Initializing validation...</span>
                    </div>
                    <div class="progress-bar-container">
                        <div id="progress-bar" class="progress-bar" style="width: 0%"></div>
                    </div>
                </div>
                
                <!-- Validation Summary (hidden until validation complete) -->
                <div id="validation-summary" class="validation-summary-badges" style="display: none;">
                </div>
                
                <!-- Map and Table Layout -->
                <div class="sites-validation-layout">
                    <div class="validation-map-panel">
                        <div id="validation-map" class="validation-map"></div>
                        <div class="map-legend">
                            <!-- First line: site status markers -->
                            <span class="legend-item"><span class="legend-dot legend-inside"></span> Inside Grid</span>
                            <span class="legend-item"><span class="legend-dot legend-extrapolate"></span> Extrapolated</span>
                            <span class="legend-item"><span class="legend-dot legend-outside"></span> Outside Grid</span>
                            <!-- Second line: grid cells and other indicators -->
                            <span class="legend-item"><span class="legend-dot legend-grid-cell"></span> Grid Cells</span>
                            <span class="legend-item legend-depth-warning">Yellow border = Depth warning</span>
                        </div>
                    </div>
                    
                    <div class="validation-table-panel">
                        <div id="validation-pagination-info" class="pagination-info"></div>
                        <div class="validation-table-container">
                            <table class="sites-table validation-results-table">
                                <thead>
                                    <tr>
                                        <th>#</th>
                                        <th>Name</th>
                                        <th>Lat</th>
                                        <th>Lon</th>
                                        <th>Status</th>
                                        <th>Dist (km)</th>
                                    </tr>
                                </thead>
                                <tbody id="validation-tbody">
                                    <tr><td colspan="6" class="empty-state">Validating...</td></tr>
                                </tbody>
                            </table>
                        </div>
                        <div id="validation-pagination-controls" class="pagination-controls"></div>
                    </div>
                </div>
                
                <!-- Warning Messages -->
                <div id="validation-warnings" class="validation-warnings"></div>
            </div>
            
            <!-- Model & Variables Section -->
            <div class="review-section">
                <h3>Model & Variables</h3>
                <div class="review-content">
                    <p><strong>Model:</strong> ${wizardState.model?.name || 'Not selected'}</p>
                    <p><strong>Variables:</strong> ${wizardState.variables.map(v => v.name).join(', ') || 'None'}</p>
                    <p><strong>Extrapolation:</strong> ${wizardState.extrapolation ? 'Enabled' : 'Disabled'}</p>
                </div>
            </div>
            
            <!-- Options Section -->
            <div class="review-section">
                <h3>Options</h3>
                <div class="review-content">
                    <p><strong>Date Range:</strong> ${wizardState.dateRange.start} to ${wizardState.dateRange.end}</p>
                    ${wizardState.depths.length > 0 ? `
                        <p><strong>Depths:</strong> ${wizardState.depths.map(d => `${Math.abs(d).toFixed(2)}m`).join(', ')}</p>
                    ` : '<p><strong>Depths:</strong> Surface only (2D variables)</p>'}
                    <p><strong>Interpolation:</strong> ${wizardState.interpolation === 'bilinear' ? 'Bilinear' : 'Nearest Neighbour'}</p>
                </div>
            </div>
            
            <!-- Estimated Download Section -->
            <div id="estimate-section" class="review-section review-estimates" style="display: none;">
                <h3>Estimated Download</h3>
                <div id="estimate-content" class="review-content">
                </div>
            </div>
            
            <!-- Important Information -->
            <div class="review-section review-important">
                <h3>⚠ Important Information</h3>
                <div class="review-content">
                    <ul class="important-list">
                        <li>Downloads run in your browser. Storage is temporary.</li>
                        <li>Keep this browser tab open during download.</li>
                        <li>Download completed files promptly (within 7 days).</li>
                        <li>Clearing browser data will delete stored extractions.</li>
                    </ul>
                </div>
            </div>
        </div>
        
        <!-- Submit button placeholder (managed by wizard) -->
        <div id="submit-section" style="display: none;">
        </div>
    `;
    
    container.appendChild(element);
    
    // Get element references
    const progressSection = element.querySelector('#validation-progress');
    const progressText = element.querySelector('#progress-text');
    const progressBar = element.querySelector('#progress-bar');
    const summarySectionEl = element.querySelector('#validation-summary');
    const tbody = element.querySelector('#validation-tbody');
    const paginationInfo = element.querySelector('#validation-pagination-info');
    const paginationControls = element.querySelector('#validation-pagination-controls');
    const warningsSection = element.querySelector('#validation-warnings');
    const estimateSection = element.querySelector('#estimate-section');
    const estimateContent = element.querySelector('#estimate-content');
    const mapContainer = element.querySelector('#validation-map');
    
    // Initialize map
    initMap();
    
    // Start validation
    startValidation();
    
    /**
     * Initialize the Leaflet map
     */
    function initMap() {
        map = L.map(mapContainer).setView([-18.5, 147], 6);
        
        // Add eAtlas basemap
        L.tileLayer.wms('https://maps.eatlas.org.au/maps/gwc/service/wms', {
            layers: 'ea-be:World_Bright-Earth-e-Atlas-basemap',
            format: 'image/jpeg',
            transparent: false,
            version: '1.1.1',
            tiled: true,
            attribution: '© eAtlas'
        }).addTo(map);
        
        // Create marker layer
        markerLayer = L.featureGroup().addTo(map);
        
        // DEBUG: Create grid cell layer (added first so it's behind markers)
        if (DEBUG_SHOW_GRID_CELLS) {
            gridCellLayer = L.featureGroup().addTo(map);
        }
        
        // Load and add GBR4 boundary
        loadBoundary();
        
        // Add initial grey markers for all sites
        addMarkersForSites(wizardState.sites, 'validating');
    }
    
    /**
     * Load GBR4 boundary
     */
    async function loadBoundary() {
        try {
            const response = await fetch('./assets/data/GBR4_boundary.json');
            const geojson = await response.json();
            
            boundaryLayer = L.geoJSON(geojson, {
                style: {
                    color: '#003d5c',
                    weight: 2,
                    fillOpacity: 0.05
                }
            }).addTo(map);
        } catch (error) {
            console.error('Failed to load GBR4 boundary:', error);
        }
    }
    
    /**
     * Add markers for sites with given status
     */
    function addMarkersForSites(sites, defaultStatus = 'validating') {
        markerLayer.clearLayers();
        
        sites.forEach((site, index) => {
            const status = site.status || defaultStatus;
            const color = getStatusColor(status);
            
            const marker = L.circleMarker([site.lat, site.lon], {
                radius: 6,
                fillColor: color,
                color: site.hasDepthWarnings ? '#ffc107' : color,
                weight: site.hasDepthWarnings ? 2 : 1,
                opacity: 1,
                fillOpacity: 0.8
            });
            
            // Add popup
            const popupContent = createPopupContent(site, index);
            marker.bindPopup(popupContent);
            
            markerLayer.addLayer(marker);
        });
        
        // Fit bounds if we have markers
        // maxZoom: 12 prevents excessive zoom for single points
        // (Grid resolution is 1-4 km; higher zoom levels are unnecessary)
        if (sites.length > 0) {
            map.fitBounds(markerLayer.getBounds(), { padding: [20, 20], maxZoom: 12 });
        }
    }
    
    /**
     * Get color for validation status
     */
    function getStatusColor(status) {
        switch (status) {
            case 'inside': return '#28a745';
            case 'extrapolate': return '#fd7e14';
            case 'outside': return '#dc3545';
            default: return '#999999';
        }
    }
    
    /**
     * Create popup content for a site marker
     */
    function createPopupContent(site, index) {
        const statusLabel = site.status === 'inside' ? 'Inside Grid' :
                           site.status === 'extrapolate' ? 'Extrapolated' :
                           site.status === 'outside' ? 'Outside Grid' : 'Validating...';
        
        let content = `
            <strong>${escapeHtml(site.name)}</strong><br>
            Latitude: ${site.lat.toFixed(4)}<br>
            Longitude: ${site.lon.toFixed(4)}<br>
            Status: ${statusLabel}
        `;
        
        if (site.distanceKm !== undefined && site.distanceKm > 0) {
            content += `<br>Distance to water: ${site.distanceKm.toFixed(2)} km`;
        }
        
        if (site.botz !== undefined) {
            content += `<br>Seafloor depth: ${site.botz.toFixed(1)}m`;
        }
        
        if (site.depthWarnings && site.depthWarnings.length > 0) {
            content += `<br><strong style="color: #856404">Depth warnings:</strong> ${site.depthWarnings.join(', ')}`;
        }
        
        return content;
    }
    
    /**
     * Start the validation process
     */
    async function startValidation() {
        isValidating = true;
        
        // Check if we have cached validation that's still valid
        const cachedValidation = wizardState.validation;
        if (cachedValidation && !shouldRevalidate(cachedValidation)) {
            console.log('[Step 4] Using cached validation results');
            validationResults = cachedValidation.results;
            
            // DEBUG: Load grid data from cache for cell visualization
            if (DEBUG_SHOW_GRID_CELLS) {
                const model = wizardState.model;
                if (gridCache.has(model.id)) {
                    cachedGridData = gridCache.get(model.id);
                }
            }
            
            // Defer event dispatch to next tick to ensure wizard event listener is attached
            setTimeout(() => onValidationComplete(cachedValidation), 0);
            return;
        }
        
        try {
            progressText.textContent = 'Loading grid data from THREDDS...';
            progressBar.style.width = '10%';
            
            const model = wizardState.model;
            
            // Check grid cache
            let gridData;
            if (gridCache.has(model.id)) {
                console.log(`[Step 4] Using cached grid for model: ${model.id}`);
                gridData = gridCache.get(model.id);
            } else {
                console.log(`[Step 4] Fetching grid for model: ${model.id}`);
                gridData = await fetchGridData(model);
                gridCache.set(model.id, gridData);
            }
            
            // DEBUG: Cache grid data for cell visualization
            if (DEBUG_SHOW_GRID_CELLS) {
                cachedGridData = gridData;
            }
            
            progressText.textContent = 'Building spatial index...';
            progressBar.style.width = '30%';
            
            // Create grid lookup
            const maxDistanceKm = model.extrapolation?.maxDistanceKm || 6.0;
            const gridLookup = new GridLookup(
                gridData.lat,
                gridData.lon,
                gridData.botz,
                { landValue: -99.0, maxExtrapolationKm: maxDistanceKm }
            );
            
            progressText.textContent = 'Validating sites...';
            progressBar.style.width = '40%';
            
            // Validate sites with progress updates
            const sites = wizardState.sites;
            const depths = wizardState.depths;
            const results = await validateSitesWithProgress(sites, gridLookup, depths);
            
            // Store results
            validationResults = results;
            
            // Cache the validation
            const validation = createValidationCache(results);
            setState('wizard.validation', validation);
            
            onValidationComplete(validation);
            
        } catch (error) {
            console.error('Validation failed:', error);
            progressText.textContent = `Validation failed: ${error.message}`;
            progressBar.style.width = '100%';
            progressBar.style.backgroundColor = '#dc3545';
        }
    }
    
    /**
     * Validate sites with progress reporting
     */
    async function validateSitesWithProgress(sites, gridLookup, depths) {
        const results = [];
        const total = sites.length;
        const batchSize = 50;
        
        for (let i = 0; i < sites.length; i += batchSize) {
            const batch = sites.slice(i, Math.min(i + batchSize, sites.length));
            
            for (const site of batch) {
                const interpolation = wizardState.interpolation || 'nearest';
                const classification = gridLookup.classifyPoint(site.lat, site.lon, depths, interpolation);
                
                // Determine depth warnings
                let depthWarnings = [];
                if (classification.type !== 'outside' && classification.botz && depths.length > 0) {
                    const seafloorDepth = classification.botz;
                    depthWarnings = depths
                        .filter(d => Math.abs(d) > seafloorDepth)
                        .map(d => `${Math.abs(d).toFixed(1)}m`);
                }
                
                results.push({
                    name: site.name,
                    lat: site.lat,
                    lon: site.lon,
                    status: classification.type,
                    distanceKm: classification.distanceKm || 0,
                    botz: classification.botz,
                    cell: classification.cell,
                    nearestCells: classification.nearestCells,
                    weights: classification.weights,
                    method: classification.method,
                    depthWarnings: depthWarnings,
                    hasDepthWarnings: depthWarnings.length > 0
                });
            }
            
            // Update progress
            const completed = Math.min(i + batchSize, sites.length);
            const percent = 40 + Math.round((completed / total) * 50);
            progressText.textContent = `Validating sites... (${completed}/${total})`;
            progressBar.style.width = `${percent}%`;
            
            // Yield to UI thread
            await new Promise(resolve => requestAnimationFrame(resolve));
        }
        
        return results;
    }
    
    /**
     * Check if we should revalidate
     */
    function shouldRevalidate(validation) {
        if (!validation) return true;
        
        const currentSiteHash = computeSiteHash(wizardState.sites);
        const currentDepths = wizardState.depths;
        const currentModel = wizardState.model?.id;
        
        if (validation.modelId !== currentModel) return true;
        if (validation.siteHash !== currentSiteHash) return true;
        if (!arraysEqual(validation.depths, currentDepths)) return true;
        
        return false;
    }
    
    /**
     * Compute a hash of the sites array
     */
    function computeSiteHash(sites) {
        return sites.map(s => `${s.name}:${s.lat}:${s.lon}`).join('|');
    }
    
    /**
     * Check if two arrays are equal
     */
    function arraysEqual(a, b) {
        if (!a || !b) return false;
        if (a.length !== b.length) return false;
        return a.every((val, idx) => val === b[idx]);
    }
    
    /**
     * Create validation cache object
     */
    function createValidationCache(results) {
        let insideCount = 0;
        let extrapolatedCount = 0;
        let outsideCount = 0;
        let depthWarningCount = 0;
        
        results.forEach(r => {
            if (r.status === 'inside') insideCount++;
            else if (r.status === 'extrapolate') extrapolatedCount++;
            else outsideCount++;
            
            if (r.hasDepthWarnings) depthWarningCount++;
        });
        
        return {
            modelId: wizardState.model?.id,
            siteHash: computeSiteHash(wizardState.sites),
            depths: [...wizardState.depths],
            results: results,
            insideCount,
            extrapolatedCount,
            outsideCount,
            depthWarningCount,
            cachedAt: Date.now()
        };
    }
    
    /**
     * Handle validation completion
     */
    function onValidationComplete(validation) {
        isValidating = false;
        
        // Hide progress
        progressSection.style.display = 'none';
        
        // Show summary badges
        summarySectionEl.style.display = 'flex';
        summarySectionEl.innerHTML = `
            <div class="summary-badge summary-inside">
                <span class="badge-count">${validation.insideCount}</span>
                <span class="badge-label">Inside Grid</span>
            </div>
            <div class="summary-badge summary-extrapolate">
                <span class="badge-count">${validation.extrapolatedCount}</span>
                <span class="badge-label">Extrapolated</span>
            </div>
            <div class="summary-badge summary-outside">
                <span class="badge-count">${validation.outsideCount}</span>
                <span class="badge-label">Outside Grid</span>
            </div>
            ${validation.depthWarningCount > 0 ? `
                <div class="summary-badge summary-depth-warning">
                    <span class="badge-count">${validation.depthWarningCount}</span>
                    <span class="badge-label">Depth Issues</span>
                </div>
            ` : ''}
        `;
        
        // Update map markers with results
        addMarkersForSites(validation.results);
        
        // DEBUG: Show grid cells that will be downloaded
        if (DEBUG_SHOW_GRID_CELLS && cachedGridData) {
            showDebugGridCells(validation.results);
        }
        
        // Update table
        renderTable(validation.results);
        
        // Show warnings
        renderWarnings(validation);
        
        // Show download estimate
        renderEstimate(validation);
        
        // Notify parent that validation is complete (enable Submit button)
        element.dispatchEvent(new CustomEvent('validationComplete', { 
            detail: { isValid: true, validation } 
        }));
    }
    
    /**
     * Render the site table with pagination
     */
    function renderTable(results) {
        const totalPages = Math.ceil(results.length / PAGE_SIZE);
        const start = currentPage * PAGE_SIZE;
        const end = Math.min(start + PAGE_SIZE, results.length);
        const pageResults = results.slice(start, end);
        
        // Update pagination info
        paginationInfo.textContent = `Showing ${start + 1}-${end} of ${results.length} sites`;
        
        // Render table rows
        tbody.innerHTML = pageResults.map((site, idx) => {
            const rowNum = start + idx + 1;
            const statusBadge = getStatusBadge(site.status);
            const distanceText = site.distanceKm > 0 ? site.distanceKm.toFixed(2) : '—';
            
            return `
                <tr class="${site.hasDepthWarnings ? 'has-depth-warning' : ''}">
                    <td>${rowNum}</td>
                    <td>${escapeHtml(site.name)}</td>
                    <td>${site.lat.toFixed(4)}</td>
                    <td>${site.lon.toFixed(4)}</td>
                    <td>${statusBadge}</td>
                    <td>${distanceText}</td>
                </tr>
            `;
        }).join('');
        
        // Render pagination controls
        if (totalPages > 1) {
            renderPaginationControls(totalPages, results);
        } else {
            paginationControls.innerHTML = '';
        }
    }
    
    /**
     * Get status badge HTML
     */
    function getStatusBadge(status) {
        switch (status) {
            case 'inside':
                return '<span class="status-badge status-ok">✓ Inside</span>';
            case 'extrapolate':
                return '<span class="status-badge status-warning">⚠ Extrap</span>';
            case 'outside':
                return '<span class="status-badge status-error">✗ Outside</span>';
            default:
                return '<span class="status-badge">...</span>';
        }
    }
    
    /**
     * Render pagination controls
     */
    function renderPaginationControls(totalPages, results) {
        let html = '<div class="pagination-buttons">';
        
        // Previous button
        html += `<button class="btn btn-sm btn-secondary" ${currentPage === 0 ? 'disabled' : ''} data-page="${currentPage - 1}">← Prev</button>`;
        
        // Page numbers (show max 5)
        const startPage = Math.max(0, currentPage - 2);
        const endPage = Math.min(totalPages, startPage + 5);
        
        for (let i = startPage; i < endPage; i++) {
            html += `<button class="btn btn-sm ${i === currentPage ? 'btn-primary' : 'btn-secondary'}" data-page="${i}">${i + 1}</button>`;
        }
        
        // Next button
        html += `<button class="btn btn-sm btn-secondary" ${currentPage === totalPages - 1 ? 'disabled' : ''} data-page="${currentPage + 1}">Next →</button>`;
        
        html += '</div>';
        paginationControls.innerHTML = html;
        
        // Add click handlers
        paginationControls.querySelectorAll('button[data-page]').forEach(btn => {
            btn.addEventListener('click', () => {
                const page = parseInt(btn.dataset.page);
                if (page >= 0 && page < totalPages) {
                    currentPage = page;
                    renderTable(results);
                }
            });
        });
    }
    
    /**
     * Render warning messages
     */
    function renderWarnings(validation) {
        const warnings = [];
        
        if (validation.outsideCount > 0) {
            warnings.push({
                type: 'error',
                message: `⚠ ${validation.outsideCount} site${validation.outsideCount > 1 ? 's are' : ' is'} outside the model grid and will return NaN for all values.`
            });
        }
        
        if (validation.extrapolatedCount > 0) {
            if (wizardState.extrapolation) {
                warnings.push({
                    type: 'info',
                    message: `ℹ ${validation.extrapolatedCount} site${validation.extrapolatedCount > 1 ? 's' : ''} will use extrapolation (IDW from nearby wet cells).`
                });
            } else {
                warnings.push({
                    type: 'warning',
                    message: `⚠ ${validation.extrapolatedCount} site${validation.extrapolatedCount > 1 ? 's are' : ' is'} on land near water but extrapolation is disabled. These will return NaN.`
                });
            }
        }
        
        if (validation.depthWarningCount > 0) {
            warnings.push({
                type: 'warning',
                message: `⚠ ${validation.depthWarningCount} site${validation.depthWarningCount > 1 ? 's have' : ' has'} selected depths exceeding the seafloor. Those depth values will be NaN.`
            });
        }
        
        if (warnings.length === 0) {
            warningsSection.innerHTML = '<p class="validation-success">✓ All sites validated successfully</p>';
        } else {
            warningsSection.innerHTML = warnings.map(w => 
                `<div class="validation-message ${w.type}">${w.message}</div>`
            ).join('');
        }
    }
    
    /**
     * Render download estimate
     */
    function renderEstimate(validation) {
        const estimates = calculateEstimates(wizardState, validation);
        
        estimateSection.style.display = 'block';
        estimateContent.innerHTML = `
            <p class="estimate-main">
                <strong>Time:</strong> ~${estimates.estimatedMinutes} minutes
            </p>
            <p class="estimate-detail">
                <strong>Chunks:</strong> ${estimates.totalChunks} 
                (${estimates.timeChunks} time × ${estimates.spatialClusters} spatial)
            </p>
            
            ${estimates.estimatedMinutes > 30 ? `
                <div class="warning-box">
                    <strong>⚠ Long Download Time</strong>
                    <p>This extraction will take a significant amount of time. 
                       Consider breaking it into smaller date ranges.</p>
                </div>
            ` : estimates.estimatedMinutes > 5 ? `
                <div class="info-box">
                    <strong>ℹ Important</strong>
                    <p>Please keep your browser tab open during the download. 
                       You can resume if interrupted.</p>
                </div>
            ` : ''}
        `;
    }
    
    /**
     * Calculate download estimates
     */
    function calculateEstimates(state, validation) {
        const startDate = new Date(state.dateRange.start);
        const endDate = new Date(state.dateRange.end);
        const durationDays = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));
        
        // Determine chunk size based on model resolution
        const isHourly = state.model.time.resolution === 'hourly' || !state.model.time.resolution;
        const daysPerChunk = isHourly ? 5 : 120;
        
        // Calculate time chunks
        const timeChunks = Math.ceil(durationDays / daysPerChunk);
        
        // Count valid sites for clustering estimate
        const validSites = validation.insideCount + 
            (state.extrapolation ? validation.extrapolatedCount : 0);
        
        // Estimate spatial clusters (1 per 50 valid sites)
        const spatialClusters = Math.max(1, Math.ceil(validSites / 50));
        
        // Total chunks
        const totalChunks = timeChunks * spatialClusters;
        
        // Estimate time (assume ~15 seconds per chunk)
        const secondsPerChunk = 15;
        const estimatedSeconds = totalChunks * secondsPerChunk;
        const estimatedMinutes = Math.ceil(estimatedSeconds / 60);
        
        return {
            durationDays,
            timeChunks,
            spatialClusters,
            totalChunks,
            estimatedMinutes
        };
    }
    
    /**
     * Escape HTML
     */
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    // ========================================================================
    // DEBUG: Grid Cell Visualization
    // Shows the cells that will be downloaded based on interpolation settings
    // ========================================================================
    
    /**
     * DEBUG: Show grid cells that will be downloaded on the map
     * @param {Array} validationResults - Validated site results
     */
    function showDebugGridCells(validationResults) {
        if (!gridCellLayer || !cachedGridData) {
            console.warn('[DEBUG] Grid cell layer or cached grid data not available');
            return;
        }
        
        gridCellLayer.clearLayers();
        
        const interpolation = wizardState.interpolation || 'nearest';
        const extrapolationEnabled = wizardState.extrapolation;
        
        // Collect unique cells to display (using Set with 'i,j' keys)
        const cellsToShow = new Map(); // key: 'i,j', value: {i, j, lat, lon, reason}
        
        // PASS 1: Draw lines from sites to their contributing grid cells
        let lineCount = 0;
        
        for (const site of validationResults) {
            const siteCells = [];
            
            if (site.status === 'inside' && site.cell) {
                // Site is inside grid - collect cell(s) based on interpolation method
                const { i, j } = site.cell;
                
                if (interpolation === 'bilinear') {
                    // Bilinear: 2x2 grid cells
                    siteCells.push({ i, j });
                    siteCells.push({ i: i + 1, j });
                    siteCells.push({ i, j: j + 1 });
                    siteCells.push({ i: i + 1, j: j + 1 });
                    
                    // Also add to cellsToShow map
                    addCellToMap(cellsToShow, i, j, 'bilinear corner');
                    addCellToMap(cellsToShow, i + 1, j, 'bilinear corner');
                    addCellToMap(cellsToShow, i, j + 1, 'bilinear corner');
                    addCellToMap(cellsToShow, i + 1, j + 1, 'bilinear corner');
                } else {
                    // Nearest neighbor - just the one cell
                    siteCells.push({ i, j });
                    addCellToMap(cellsToShow, i, j, 'nearest');
                }
            } else if (site.status === 'extrapolate' && extrapolationEnabled && site.nearestCells) {
                // Extrapolation - use nearest cells
                for (const cell of site.nearestCells) {
                    siteCells.push({ i: cell.i, j: cell.j });
                    addCellToMap(cellsToShow, cell.i, cell.j, 'extrapolation source');
                }
            }
            // 'outside' sites don't contribute any cells
            
            // Draw lines from this site to its contributing cells
            for (const cell of siteCells) {
                const cellLat = cachedGridData.lat[cell.j]?.[cell.i];
                const cellLon = cachedGridData.lon[cell.j]?.[cell.i];
                
                // Only draw line if cell coordinates are valid
                if (cellLat !== undefined && cellLon !== undefined && 
                    !isNaN(cellLat) && !isNaN(cellLon)) {
                    
                    const line = L.polyline(
                        [[site.lat, site.lon], [cellLat, cellLon]],
                        {
                            color: '#666666',
                            weight: 1,
                            opacity: 0.4,
                            dashArray: '4, 4'
                        }
                    );
                    
                    gridCellLayer.addLayer(line);
                    lineCount++;
                }
            }
        }
        
        console.log(`[DEBUG] Drew ${lineCount} lines connecting sites to grid cells`);
        console.log(`[DEBUG] Showing ${cellsToShow.size} unique grid cells`);
        
        // PASS 2: Add markers for each unique cell
        for (const [key, cell] of cellsToShow) {
            const lat = cachedGridData.lat[cell.j]?.[cell.i];
            const lon = cachedGridData.lon[cell.j]?.[cell.i];
            
            if (lat === undefined || lon === undefined || isNaN(lat) || isNaN(lon)) {
                console.warn(`[DEBUG] Invalid coordinates for cell [${cell.i}, ${cell.j}]`);
                continue;
            }
            
            const marker = L.circleMarker([lat, lon], {
                radius: 3,
                fillColor: '#000000',
                color: '#000000',
                weight: 1,
                opacity: 0.5,
                fillOpacity: 0.5
            });
            
            // Popup showing i,j and reason
            marker.bindPopup(`
                <strong>Grid Cell</strong><br>
                i: ${cell.i}<br>
                j: ${cell.j}<br>
                Lat: ${lat.toFixed(4)}<br>
                Lon: ${lon.toFixed(4)}<br>
                Reason: ${cell.reason}
            `);
            
            gridCellLayer.addLayer(marker);
        }
        
        // Bring site markers to front (so they appear above lines and grid cells)
        if (markerLayer) {
            markerLayer.bringToFront();
        }
    }
    
    /**
     * DEBUG: Add a cell to the map collection
     * @param {Map} cellsToShow - Map of cells to display
     * @param {number} i - Cell i index
     * @param {number} j - Cell j index  
     * @param {string} reason - Why this cell is included
     */
    function addCellToMap(cellsToShow, i, j, reason) {
        const key = `${i},${j}`;
        if (!cellsToShow.has(key)) {
            cellsToShow.set(key, { i, j, reason });
        }
    }
    
    // ========================================================================
    // END DEBUG
    // ========================================================================
    
    // Expose method to check if validation is complete
    element.isValidationComplete = () => !isValidating && validationResults !== null;
    element.getValidationResults = () => validationResults;
    
    return element;
}
