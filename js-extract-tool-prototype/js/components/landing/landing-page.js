/**
 * Landing Page Component
 * Home page with hero section and overview
 */

/**
 * Landing page content sections (without hero)
 */
function LandingPageContent() {
    return `
        <div class="landing-page-content">
            <!-- Time Series Extraction Section -->
            <section class="section">
                <div class="container">
                    <div class="content-row">
                        <div class="content-text">
                            <h2 class="section-title">Time Series Extraction</h2>
                            <p class="section-description">
                                This tool allows you to extract time series data for the environmental variables and locations of interest from the eReefs models.
                            </p>
                        </div>
                        <div class="content-media">
                            <img src="assets/images/extraction-overview.svg" 
                                 alt="Extraction Overview"
                                 onerror="this.style.display='none';">
                        </div>
                    </div>
                </div>
            </section>
            
            <!-- eReefs Models Section -->
            <section class="section" style="background-color: white;">
                <div class="container">
                    <div class="content-row reverse">
                        <div class="content-text">
                            <h2 class="section-title">eReefs Models</h2>
                            <p class="section-description">
                                This tool provides access to the eReefs environmental models. These models capture the 3D dynamics of the waters of the Great Barrier Reef (GBR). This suite is broken into modelling the movement of the water (hydrodynamics), and constituents of the water (biogeochemicals). These models provide an estimate of common environmental variables (temperature, salinity, current, light, turbidity, nutrients) at all locations on the GBR over a 9 year time span.
                            </p>
                            <p style="margin-top: var(--spacing-lg); font-style: italic; color: var(--color-muted);">Example visualisation of the eReefs 4 km hydrodynamic model</p>
                        </div>
                        <div class="content-media">
                            <video controls>
                                <source src="assets/videos/eReefs-overview-800px-800kbps.mp4" type="video/mp4">
                                <img src="assets/images/eReefs-overview-snapshot.png" 
                                     alt="eReefs Model Overview">
                            </video>
                        </div>
                    </div>
                </div>
            </section>
            
            <!-- Available Model Data Section -->
            <section class="section">
                <div class="container">
                    <div class="content-row">
                        <div class="content-text">
                            <h2 class="section-title">Available Model Data</h2>
                            <p class="section-description">
                                Each model is available over a different time span and sample rate. The hydrodynamics is modelled at 1 km and 4 km resolution and is available as hourly data. The biogeochemical model is available at 4 km resolution and has daily (midday sample) data available.
                            </p>
                            <div style="margin-top: var(--spacing-lg);">
                                <h3>Hydrodynamic:</h3>
                                <ul>
                                    <li>1km: December 2014 - 2024, hourly</li>
                                    <li>4km: September 2010 - 2022, hourly</li>
                                </ul>
                                <h3 style="margin-top: var(--spacing-md);">Biogeochemical:</h3>
                                <ul>
                                    <li>4km: January 2015 - 2019, daily</li>
                                </ul>
                            </div>
                        </div>
                        <div class="content-media">
                            <img src="assets/images/grid-comparison-map-1x.png"
                                 srcset="assets/images/grid-comparison-map-1x.png 1x, assets/images/grid-comparison-map-2x.png 2x"
                                 alt="Comparison of GBR1 and GBR4 model grids"
                                 onerror="this.style.display='none';">
                        </div>
                    </div>
                </div>
            </section>
            
            <!-- CTA Section -->
            <section class="section" style="background-color: white;">
                <div class="container text-center">
                    <h2 class="section-title">Ready to Extract Data?</h2>
                    <p class="section-description">
                        Start the extraction wizard to download eReefs data for your sites
                    </p>
                    <a href="#wizard" class="btn btn-primary btn-lg">Start New Extraction</a>
                </div>
            </section>
        </div>
    `;
}

/**
 * Render landing page
 */
export function renderLandingPage() {
    // For landing page, we need special layout:
    // 1. Hero goes before app-container (full width)
    // 2. Rest of content goes in main-content
    
    const appContainer = document.querySelector('.app-container');
    const mainContent = document.getElementById('main-content');
    
    if (!appContainer || !mainContent) return;
    
    // Remove any existing hero
    const existingHero = document.querySelector('.landing-hero-wrapper');
    if (existingHero) {
        existingHero.remove();
    }
    
    // Create hero wrapper and insert before app-container
    const heroWrapper = document.createElement('div');
    heroWrapper.className = 'landing-hero-wrapper';
    heroWrapper.innerHTML = `
        <section class="hero">
            <video class="hero-video" autoplay muted loop playsinline>
                <source src="assets/videos/ereefs-hero-keppels-480p-2mbps.mp4" type="video/mp4">
            </video>
            <div class="hero-overlay"></div>
            <div class="hero-content">
                <h1 class="hero-title">eReefs Data Extraction Tool</h1>
                <p class="hero-subtitle">
                    Download environmental conditions at your research sites on the Great Barrier Reef
                </p>
                <a href="#wizard" class="btn btn-primary btn-lg">Get started</a>
            </div>
        </section>
    `;
    appContainer.parentNode.insertBefore(heroWrapper, appContainer);
    
    // Render the rest of the landing page content (without footer)
    mainContent.innerHTML = LandingPageContent();
    
    // Remove any existing footer
    const existingFooter = document.querySelector('.landing-footer-wrapper');
    if (existingFooter) {
        existingFooter.remove();
    }
    
    // Create footer wrapper and insert after app-container
    const footerWrapper = document.createElement('div');
    footerWrapper.className = 'landing-footer-wrapper';
    footerWrapper.innerHTML = LandingFooter();
    appContainer.parentNode.insertBefore(footerWrapper, appContainer.nextSibling);
}

/**
 * Landing page footer
 */
function LandingFooter() {
    return `
        <footer class="landing-footer">
            <div class="container">
                <h3 style="margin-bottom: var(--spacing-lg); text-align: center;">eReefs Collaborators</h3>
                <div style="display: flex; justify-content: center; align-items: center; gap: var(--spacing-xl); flex-wrap: wrap; margin-bottom: var(--spacing-xl);">
                    <img src="assets/images/GBRF-logo.png" alt="Great Barrier Reef Foundation" style="height: 60px;" onerror="this.style.display='none';">
                    <img src="assets/images/CSIRO-logo.png" alt="CSIRO" style="height: 60px;" onerror="this.style.display='none';">
                    <img src="assets/images/AIMS-logo.png" alt="Australian Institute of Marine Science" style="height: 60px;" onerror="this.style.display='none';">
                    <img src="assets/images/QLD-Gov-logo.png" alt="Queensland Government" style="height: 60px;" onerror="this.style.display='none';">
                </div>
                <p style="text-align: center; margin-bottom: var(--spacing-md);">
                    The eReefs research project is a collaboration between the Great Barrier Reef Foundation, Bureau of Meteorology, CSIRO, the Australian Institute of Marine Science, and Queensland Government.
                </p>
                <p style="font-size: var(--font-size-sm); text-align: center;">
                    <a href="https://www.ereefs.org.au/disclaimer/">Disclaimer</a> | 
                    <a href="https://www.ereefs.org.au/privacy/">Privacy Policy</a> | 
                    <a href="https://www.ereefs.org.au/contact/">Contact Us</a>
                </p>
            </div>
        </footer>
    `;
}

