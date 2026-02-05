/**
 * Navigation Component
 * Side navigation menu
 */

import { router } from '../router.js';

export function NavigationComponent() {
    const nav = document.createElement('div');
    nav.className = 'navigation-container';
    nav.innerHTML = `
        <ul class="nav-menu">
            <li class="nav-item">
                <a href="#landing" class="nav-link" data-route="landing">
                    <span class="nav-icon">🏠</span>
                    <span class="nav-text">Home</span>
                </a>
            </li>
            <li class="nav-item">
                <a href="#wizard" class="nav-link" data-route="wizard">
                    <span class="nav-icon">✨</span>
                    <span class="nav-text">Extract Data</span>
                </a>
            </li>
            <li class="nav-item">
                <a href="#downloads" class="nav-link" data-route="downloads">
                    <span class="nav-icon">📥</span>
                    <span class="nav-text">Downloads</span>
                </a>
            </li>
        </ul>
        <div class="nav-footer">
            <p class="nav-footer-text">eReefs Data Extraction Tool</p>
            <p class="nav-footer-version">Version 1.0</p>
        </div>
    `;
    
    return nav;
}

/**
 * Initialize navigation component
 */
export function initNavigation() {
    const navContainer = document.getElementById('side-navigation');
    if (navContainer) {
        const nav = NavigationComponent();
        navContainer.appendChild(nav);
        applyNavigationStyles();
        setupActiveLinks();
    }
}

/**
 * Setup active link highlighting
 */
function setupActiveLinks() {
    // Update active link on route change
    window.addEventListener('hashchange', updateActiveLink);
    updateActiveLink();
}

/**
 * Update active link based on current route
 */
function updateActiveLink() {
    const hash = window.location.hash.slice(1) || 'landing';
    const links = document.querySelectorAll('.nav-link');
    
    links.forEach(link => {
        const route = link.getAttribute('data-route');
        if (route === hash) {
            link.classList.add('active');
        } else {
            link.classList.remove('active');
        }
    });
}

/**
 * Apply navigation-specific styles
 */
function applyNavigationStyles() {
    const style = document.createElement('style');
    style.textContent = `
        .navigation-container {
            height: 100%;
            display: flex;
            flex-direction: column;
            padding: var(--spacing-lg);
        }
        
        .nav-menu {
            list-style: none;
            padding: 0;
            margin: 0;
            flex: 1;
        }
        
        .nav-item {
            margin-bottom: var(--spacing-xs);
        }
        
        .nav-link {
            display: flex;
            align-items: center;
            gap: var(--spacing-md);
            padding: var(--spacing-md);
            color: var(--color-text-dark);
            border-radius: var(--border-radius-sm);
            transition: all var(--transition-fast);
            font-weight: var(--font-weight-medium);
        }
        
        .nav-link:hover {
            background-color: var(--ereefs-white);
            color: var(--color-primary);
            text-decoration: none;
            box-shadow: var(--shadow-sm);
        }
        
        .nav-link.active {
            background-color: var(--color-primary);
            color: var(--color-text-light);
        }
        
        .nav-icon {
            font-size: 1.5rem;
            width: 30px;
            text-align: center;
        }
        
        .nav-text {
            font-size: 1rem;
        }
        
        .nav-footer {
            border-top: var(--border-width) var(--border-style) var(--border-color);
            padding-top: var(--spacing-md);
            margin-top: var(--spacing-md);
            text-align: center;
        }
        
        .nav-footer-text {
            font-size: var(--font-size-sm);
            color: var(--color-muted);
            margin-bottom: var(--spacing-xs);
        }
        
        .nav-footer-version {
            font-size: var(--font-size-sm);
            color: var(--color-muted);
            font-weight: var(--font-weight-bold);
        }
        
        @media (max-width: 768px) {
            .navigation-container {
                padding: var(--spacing-md);
            }
            
            .nav-menu {
                display: flex;
                gap: var(--spacing-sm);
            }
            
            .nav-item {
                margin-bottom: 0;
                flex: 1;
            }
            
            .nav-link {
                flex-direction: column;
                text-align: center;
                padding: var(--spacing-sm);
            }
            
            .nav-text {
                font-size: var(--font-size-sm);
            }
            
            .nav-footer {
                display: none;
            }
        }
    `;
    document.head.appendChild(style);
}
