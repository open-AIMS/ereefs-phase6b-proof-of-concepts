/**
 * Header Component
 * Global application header with branding
 */

import { router } from '../router.js';

export function HeaderComponent() {
    const header = document.createElement('div');
    header.className = 'header-container';
    header.innerHTML = `
        <div class="header-content">
            <div class="header-brand">
                <img src="assets/images/eReefs_logo.png" 
                     alt="eReefs Logo" 
                     class="header-logo"
                     onerror="this.style.display='none'; this.nextElementSibling.style.display='block';">
                <span class="header-logo-text" style="display: none;">eReefs</span>
                <span class="header-title">Data Extraction Tool</span>
            </div>
            <button class="header-menu-toggle" aria-label="Toggle navigation menu">
                <span></span>
                <span></span>
                <span></span>
            </button>
            <nav class="header-nav">
                <a href="https://www.ereefs.org.au/" class="header-nav-link">Home</a>
                <a href="https://www.ereefs.org.au/about/" class="header-nav-link">About</a>
                <a href="https://www.ereefs.org.au/research/" class="header-nav-link">Research</a>
                <a href="https://www.ereefs.org.au/outputs/" class="header-nav-link">Outputs</a>
                <a href="https://www.ereefs.org.au/contact/" class="header-nav-link">Contact</a>
            </nav>
        </div>
    `;
    
    // Add click handler for hamburger menu
    setTimeout(() => {
        const toggle = header.querySelector('.header-menu-toggle');
        const nav = header.querySelector('.header-nav');
        if (toggle && nav) {
            toggle.addEventListener('click', () => {
                nav.classList.toggle('open');
                toggle.classList.toggle('open');
            });
        }
    }, 0);
    
    return header;
}

/**
 * Initialize header component
 */
export function initHeader() {
    const headerContainer = document.getElementById('app-header');
    if (headerContainer) {
        const header = HeaderComponent();
        headerContainer.appendChild(header);
        applyHeaderStyles();
    }
}

/**
 * Apply header-specific styles
 */
function applyHeaderStyles() {
    const style = document.createElement('style');
    style.textContent = `
        .header-container {
            height: var(--header-height);
            display: flex;
            align-items: center;
            background-color: rgb(15, 82, 140);
        }
        
        .header-content {
            width: 100%;
            max-width: var(--max-content-width);
            margin: 0 auto;
            padding: 0 var(--spacing-xl);
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        
        .header-brand {
            display: flex;
            align-items: center;
            gap: var(--spacing-md);
        }
        
        .header-logo {
            height: 50px;
            width: auto;
        }
        
        .header-logo-text {
            font-size: var(--font-size-xl);
            font-weight: var(--font-weight-bold);
            color: var(--color-text-light);
        }
        
        .header-title {
            font-size: var(--font-size-lg);
            font-weight: var(--font-weight-medium);
            color: var(--color-text-light);
            margin: 0;
        }
        
        .header-menu-toggle {
            display: none;
            flex-direction: column;
            gap: 4px;
            background: none;
            border: none;
            cursor: pointer;
            padding: 8px;
        }
        
        .header-menu-toggle span {
            display: block;
            width: 25px;
            height: 3px;
            background-color: var(--color-text-light);
            transition: all var(--transition-fast);
        }
        
        .header-menu-toggle.open span:nth-child(1) {
            transform: rotate(45deg) translate(5px, 5px);
        }
        
        .header-menu-toggle.open span:nth-child(2) {
            opacity: 0;
        }
        
        .header-menu-toggle.open span:nth-child(3) {
            transform: rotate(-45deg) translate(7px, -6px);
        }
        
        .header-nav {
            display: flex;
            gap: var(--spacing-lg);
        }
        
        .header-nav-link {
            font-weight: var(--font-weight-medium);
            color: var(--color-text-light);
            transition: all var(--transition-fast);
            padding: var(--spacing-sm) var(--spacing-md);
            border-radius: var(--border-radius-sm);
        }
        
        .header-nav-link:hover {
            color: var(--color-text-light);
            background-color: rgba(255, 255, 255, 0.1);
            text-decoration: none;
        }
        
        .header-nav-link.active {
            color: var(--color-primary);
            font-weight: var(--font-weight-bold);
        }
        
        @media (max-width: 880px) {
            .header-content {
                position: relative;
            }
            
            .header-menu-toggle {
                display: flex;
            }
            
            .header-nav {
                position: absolute;
                top: 100%;
                right: 0;
                background-color: rgb(15, 82, 140);
                flex-direction: column;
                padding: var(--spacing-md);
                box-shadow: var(--shadow-lg);
                display: none;
                min-width: 200px;
            }
            
            .header-nav.open {
                display: flex;
            }
            
            .header-title {
                font-size: 1rem;
            }
        }
        
        @media (max-width: 768px) {
            .header-content {
                padding: var(--spacing-md);
            }
            
            .header-brand {
                gap: var(--spacing-sm);
            }
            
            .header-title {
                font-size: 0.875rem;
            }
        }
    `;
    document.head.appendChild(style);
}
