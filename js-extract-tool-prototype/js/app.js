/**
 * Application Bootstrap
 * Main entry point for the application
 */

import { router } from './router.js';
import { initHeader } from './components/header.js';
import { initNavigation } from './components/navigation.js';
import { renderLandingPage } from './components/landing/landing-page.js';
import { Wizard } from './components/wizard/wizard.js';
import { renderDownloadsPage } from './components/downloads/downloads-page.js';

/**
 * Initialize the application
 */
async function initApp() {
    console.log('Initializing eReefs Data Extraction Tool...');
    
    // Initialize header and navigation
    initHeader();
    initNavigation();
    
    // Register routes
    registerRoutes();
    
    console.log('Application initialized successfully');
}

/**
 * Register all application routes
 */
function registerRoutes() {
    // Landing page
    router.register('landing', () => {
        console.log('Navigating to: Landing page');
        renderLandingPage();
    });
    
    // Wizard (placeholder for now)
    router.register('wizard', () => {
        console.log('Navigating to: Wizard');
        // Remove landing hero if it exists
        cleanupLandingHero();
        
        const mainContent = document.getElementById('main-content');
        if (mainContent) {
            mainContent.innerHTML = '';
            Wizard(mainContent);
        }
    });
    
    // Downloads page (placeholder for now)
    router.register('downloads', () => {
        console.log('Navigating to: Downloads');
        // Remove landing hero if it exists
        cleanupLandingHero();
        
        const mainContent = document.getElementById('main-content');
        if (mainContent) {
            mainContent.innerHTML = '';
            renderDownloadsPage(mainContent);
        }
    });
}

/**
 * Clean up landing page hero
 */
function cleanupLandingHero() {
    const heroWrapper = document.querySelector('.landing-hero-wrapper');
    if (heroWrapper) {
        heroWrapper.remove();
    }
    const footerWrapper = document.querySelector('.landing-footer-wrapper');
    if (footerWrapper) {
        footerWrapper.remove();
    }
}

/**
 * Render a placeholder page
 * @param {string} title - Page title
 * @param {string} message - Message to display
 */
function renderPlaceholder(title, message) {
    const mainContent = document.getElementById('main-content');
    if (mainContent) {
        mainContent.innerHTML = `
            <div class="container">
                <div class="wizard-placeholder">
                    <h1>${title}</h1>
                    <p style="font-size: var(--font-size-lg); margin: var(--spacing-xl) 0;">
                        ${message}
                    </p>
                    <div class="spinner" style="margin: var(--spacing-xl) auto;"></div>
                    <p style="margin-top: var(--spacing-xl);">
                        <a href="#landing" class="btn btn-primary">Return to Home</a>
                    </p>
                </div>
            </div>
        `;
    }
}

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}
