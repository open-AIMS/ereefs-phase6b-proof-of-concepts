/**
 * Router Module
 * Simple hash-based routing for single-page navigation
 */

class Router {
    constructor() {
        this.routes = {};
        this.currentRoute = null;
        
        // Listen for hash changes
        window.addEventListener('hashchange', () => this.handleRouteChange());
        
        // Handle initial load
        window.addEventListener('load', () => this.handleRouteChange());
    }
    
    /**
     * Register a route
     * @param {string} path - Route path (e.g., 'home', 'wizard', 'downloads')
     * @param {Function} handler - Function to call when route is activated
     */
    register(path, handler) {
        this.routes[path] = handler;
    }
    
    /**
     * Navigate to a route
     * @param {string} path - Route path
     */
    navigate(path) {
        window.location.hash = path;
    }
    
    /**
     * Handle route changes
     */
    handleRouteChange() {
        // Get the hash without the '#' symbol
        let hash = window.location.hash.slice(1) || 'landing';
        
        // Remove leading slash if present (handle both #/path and #path formats)
        if (hash.startsWith('/')) {
            hash = hash.slice(1);
        }
        
        // Default to landing if empty
        if (!hash) {
            hash = 'landing';
        }
        
        // Update body class for route-specific styling
        document.body.className = `route-${hash}`;
        
        // Check if route exists
        if (this.routes[hash]) {
            this.currentRoute = hash;
            this.routes[hash]();
        } else {
            // Default to landing page if route not found
            console.warn(`Route not found: ${hash}, redirecting to landing`);
            this.navigate('landing');
        }
    }
    
    /**
     * Get current route
     * @returns {string} Current route path
     */
    getCurrentRoute() {
        return this.currentRoute;
    }
}

// Export singleton instance
export const router = new Router();
