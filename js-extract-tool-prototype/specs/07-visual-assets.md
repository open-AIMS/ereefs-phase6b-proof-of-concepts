# 07 - Visual Assets and Branding

**Part of:** [eReefs Data Extraction Tool Specification](00-index.md)  
**Status:** Draft  
**Last Updated:** February 5, 2026

---

## Table of Contents

1. [Asset Inventory](#1-asset-inventory)
2. [Landing Page Layout](#2-landing-page-layout)
3. [Global Header](#3-global-header)
4. [Footer Structure](#4-footer-structure)
5. [Color Scheme and Typography](#5-color-scheme-and-typography)
6. [Logo Usage Guidelines](#6-logo-usage-guidelines)
7. [Responsive Image References](#7-responsive-image-references)

---

## 1. Asset Inventory

All visual assets are located in the `assets/` directory:

```
js-extract-tool-prototype/
└── assets/
    ├── data/
    │   └── GBR4_boundary.json          # Bounding polygon of GBR4 model
    ├── images/
    │   ├── AIMS-logo.png               # Footer collaborator logo
    │   ├── CSIRO-logo.png              # Footer collaborator logo
    │   ├── eReefs_logo.png             # Top banner logo (left)
    │   ├── eReefs-overview-snapshot.png
    │   ├── extraction-overview.svg     # Landing page diagram
    │   ├── GBRF-logo.png               # Footer collaborator logo
    │   ├── grid-comparison-map-1x.png
    │   ├── grid-comparison-map-2x.png  # Landing page diagram (high-res)
    │   ├── page-header.jpg             # Wizard header background
    │   └── QLD-Gov-logo.png            # Footer collaborator logo
    ├── styles/
    │   └── _ereefs-reset-variables.scss # eReefs colors and fonts
    └── videos/
        ├── ereefs-hero-keppels-480p-2mbps.mp4      # Landing page hero video
        └── eReefs-overview-800px-800kbps.mp4       # Landing page explainer video
```

### 1.1 Data Files

**GBR4_boundary.json**
* Bounding polygon of the GBR4 model data (Great Barrier Reef and Coral Sea)
* GBR1 is nested inside this boundary
* Used for initial site validation in Step 1
* Format: GeoJSON polygon

### 1.2 Images

**Logos:**
* `eReefs_logo.png` - Primary eReefs branding, top banner left
* `AIMS-logo.png` - Australian Institute of Marine Science
* `CSIRO-logo.png` - CSIRO collaborator
* `GBRF-logo.png` - Great Barrier Reef Foundation
* `QLD-Gov-logo.png` - Queensland Government

**Diagrams:**
* `extraction-overview.svg` - SVG diagram explaining extraction process
* `grid-comparison-map-1x.png` - Standard resolution (for normal displays)
* `grid-comparison-map-2x.png` - High resolution (for retina displays)
* `eReefs-overview-snapshot.png` - Static fallback for video

**Background Images:**
* `page-header.jpg` - Background image for wizard header section

### 1.3 Videos

**ereefs-hero-keppels-480p-2mbps.mp4**
* Landing page hero video
* Resolution: 480p
* Bitrate: 2 Mbps
* Usage: Header background video (looped, autoplay, muted)

**eReefs-overview-800px-800kbps.mp4**
* Landing page explainer video
* Resolution: 800px width
* Bitrate: 800 kbps
* Usage: Model overview section (user-initiated playback)

### 1.4 Styles

**_ereefs-reset-variables.scss**
* SCSS variables for eReefs brand colors
* Font definitions
* Used to maintain consistent branding with main eReefs website

---

## 2. Landing Page Layout

### 2.1 Overview

The landing page introduces users to the data extraction tool and provides entry to the wizard.

### 2.2 Hero Section

**Layout:**

```
┌──────────────────────────────────────────────────────────────────┐
│                                                                  │
│         [Video Background: ereefs-hero-keppels-480p-2mbps.mp4]   │
│         [Black overlay: opacity 0.4]                             │
│                                                                  │
│              eReefs Data Extraction Tool                         │
│              (white, bold 700, 3em)                              │
│                                                                  │
│       Download environmental conditions at your research         │
│              sites on the Great Barrier Reef                     │
│              (#55a6d9, 2.2em)                                    │
│                                                                  │
│              [ Get started ]                                     │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

**Elements:**

* Background video (looped, autoplay, muted)
* Black semi-transparent overlay (opacity 0.4)
* **Primary heading:** "eReefs Data Extraction Tool"
  * Color: White (`#ffffff`)
  * Font weight: 700 (bold)
  * Font size: 3em
* **Subtitle:** "Download environmental conditions at your research sites on the Great Barrier Reef"
  * Color: `#55a6d9` (muted blue)
  * Font size: 2.2em
* **Call-to-action button:** "Get started"
  * Opens extraction wizard

**HTML Structure:**

```html
<section class="hero">
  <video autoplay loop muted playsinline class="hero-video">
    <source src="assets/videos/ereefs-hero-keppels-480p-2mbps.mp4" type="video/mp4">
  </video>
  <div class="hero-overlay"></div>
  <div class="hero-content">
    <h1 class="hero-title">eReefs Data Extraction Tool</h1>
    <p class="hero-subtitle">Download environmental conditions at your research sites on the Great Barrier Reef</p>
    <button class="hero-cta">Get started</button>
  </div>
</section>
```

**CSS Specifications:**

```css
.hero {
  position: relative;
  width: 100%;
  height: 100vh;
  overflow: hidden;
}

.hero-video {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.hero-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.4);
}

.hero-content {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  text-align: center;
  padding: 2rem;
}

.hero-title {
  color: #ffffff;
  font-weight: 700;
  font-size: 3em;
  margin-bottom: 1rem;
}

.hero-subtitle {
  color: #55a6d9;
  font-size: 2.2em;
  margin-bottom: 2rem;
}

.hero-cta {
  /* Large prominent button styling */
  font-size: 1.5em;
  padding: 1rem 3rem;
  /* Additional button styles */
}
```

### 2.3 Time Series Extraction Section

**Content:**

> **Time Series Extraction**
> 
> This tool allows you to extract time series data for the environmental variables and locations of interest from the eReefs models.

**Visual:**

Diagram: `assets/images/extraction-overview.svg`

**Layout:**

```
┌──────────────────────────────────────────────────────────────────┐
│  Time Series Extraction                                          │
│                                                                  │
│  This tool allows you to extract time series data for the       │
│  environmental variables and locations of interest from the      │
│  eReefs models.                                                  │
│                                                                  │
│  [extraction-overview.svg diagram]                               │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

### 2.4 eReefs Models Section

**Content:**

> **eReefs Models**
> 
> This tool provides access to the eReefs environmental models. These models capture the 3D dynamics of the waters of the Great Barrier Reef (GBR). This suite is broken into modelling the movement of the water (hydrodynamics), and constituents of the water (biogeochemicals). These models provide an estimate of common environmental variables (temperature, salinity, current, light, turbidity, nutrients) at all locations on the GBR over a 9 year time span.
> 
> Example visualisation of the eReefs 4 km hydrodynamic model.

**Visual:**

Video player: `assets/videos/eReefs-overview-800px-800kbps.mp4`

**Layout:**

```
┌──────────────────────────────────────────────────────────────────┐
│  eReefs Models                                                   │
│                                                                  │
│  [Explanatory paragraph]                                         │
│                                                                  │
│  Example visualisation of the eReefs 4 km hydrodynamic model.   │
│                                                                  │
│  [Video player: eReefs-overview-800px-800kbps.mp4]               │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

### 2.5 Available Model Data Section

**Content:**

> **Available Model Data**
> 
> Each model is available over a different time span and sample rate. The hydrodynamics is modelled at 1 km and 4 km resolution and is available as hourly data. The biogeochemical model is available at 4 km resolution and has daily (midday sample) data available.
> 
> **Hydrodynamic:**
> * 1km: December 2014 - 2024, hourly
> * 4km: September 2010 - 2022, hourly
> 
> **Biogeochemical:**
> * 4km: January 2015 - 2019, daily

**Visual:**

Image: `assets/images/grid-comparison-map-2x.png`

Use `srcset` for responsive images:

```html
<img 
  src="assets/images/grid-comparison-map-1x.png"
  srcset="assets/images/grid-comparison-map-1x.png 1x, 
          assets/images/grid-comparison-map-2x.png 2x"
  alt="Comparison of GBR1 and GBR4 model grids"
>
```

**Layout:**

```
┌──────────────────────────────────────────────────────────────────┐
│  Available Model Data                                            │
│                                                                  │
│  [Explanatory paragraph]                                         │
│                                                                  │
│  Hydrodynamic:                                                   │
│  • 1km: December 2014 - 2024, hourly                             │
│  • 4km: September 2010 - 2022, hourly                            │
│                                                                  │
│  Biogeochemical:                                                 │
│  • 4km: January 2015 - 2019, daily                               │
│                                                                  │
│  [Grid comparison map]                                           │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

---

## 3. Global Header

### 3.1 Layout

**Note:** This header is **consistent across all pages** of the application.

```
┌──────────────────────────────────────────────────────────────────┐
│  [Logo] eReefs Data Extraction Tool    Home About Research Outputs Contact  │
└──────────────────────────────────────────────────────────────────┘
```

### 3.2 Elements

**Left Side:**
* eReefs logo: `assets/images/eReefs_logo.png`
* Application name text: "eReefs Data Extraction Tool"
* Logo links to `#landing` (home page within app)

**Right Side - Navigation Links:**

| Link | URL | Behavior |
|------|-----|----------|
| Home | `https://www.ereefs.org.au/` | Navigate away (external) |
| About | `https://www.ereefs.org.au/about/` | Navigate away (external) |
| Research | `https://www.ereefs.org.au/research/` | Navigate away (external) |
| Outputs | `https://www.ereefs.org.au/outputs/` | Navigate away (external) |
| Contact | `https://www.ereefs.org.au/contact/` | Navigate away (external) |

**Note:** These links navigate away from the extraction tool to the existing eReefs website. The data extraction tool itself is conceptually part of "Outputs" but lives as its own page.

**Mobile Behavior (<880px):**
* Navigation collapses to hamburger menu (☰)
* Menu expands as dropdown when hamburger clicked
* Menu has eReefs dark blue background

### 3.3 Styling

* Background: eReefs brand blue `rgb(15, 82, 140)` (formerly `#003d5c`)
* Logo height: ~50px
* Application name text: White, medium size (1.25rem)
* Navigation links: White text, hover effects (brightness increase)
* Fixed positioning (remains visible on scroll)
* Hamburger menu: Three horizontal bars with animated transition

**HTML Structure:**

```html
<header class="global-header">
  <div class="header-left">
    <img src="assets/images/eReefs_logo.png" alt="eReefs logo" class="header-logo">
    <span class="header-title">eReefs Data Extraction Tool</span>
  </div>
  <nav class="header-nav">
    <a href="https://www.ereefs.org.au/">Home</a>
    <a href="https://www.ereefs.org.au/about/">About</a>
    <a href="https://www.ereefs.org.au/research/">Research</a>
    <a href="https://www.ereefs.org.au/outputs/">Outputs</a>
    <a href="https://www.ereefs.org.au/contact/">Contact</a>
  </nav>
</header>
```

---

## 4. Footer Structure

### 4.1 Layout

**Note:** Footer appears only on the landing page and renders full-width below all other content.

```
┌──────────────────────────────────────────────────────────────────┐
│                         eReefs Collaborators                     │
│                                                                  │
│  [GBRF Logo]  [CSIRO Logo]  [AIMS Logo]  [QLD Gov Logo]         │
│                                                                  │
│  The eReefs research project is a collaboration between the     │
│  Great Barrier Reef Foundation, Bureau of Meteorology, CSIRO,   │
│  the Australian Institute of Marine Science, and Queensland     │
│  Government.                                                     │
│                                                                  │
│  Disclaimer  |  Privacy Policy  |  Contact Us                   │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

### 4.2 Content

**Section Title:**
"eReefs Collaborators"

**Collaborator Logos (Horizontal):**
* Great Barrier Reef Foundation: `assets/images/GBRF-logo.png`
* CSIRO: `assets/images/CSIRO-logo.png`
* Australian Institute of Marine Science: `assets/images/AIMS-logo.png`
* Queensland Government: `assets/images/QLD-Gov-logo.png`

**Description:**

> The eReefs research project is a collaboration between the Great Barrier Reef Foundation, Bureau of Meteorology, CSIRO, the Australian Institute of Marine Science, and Queensland Government.

**Footer Links:**
* Disclaimer → `https://www.ereefs.org.au/disclaimer/`
* Privacy Policy → `https://www.ereefs.org.au/privacy/`
* Contact Us → `https://www.ereefs.org.au/contact/`

### 4.3 Logo Sizing

* All logos scaled to consistent height (~60px)
* Maintain aspect ratio
* Equal spacing between logos (flexbox with gap)
* Center-aligned
* Images fail gracefully if missing

### 4.4 Styling

* Background color: eReefs dark blue `rgb(15, 82, 140)`
* Text color: White
* Padding: Large spacing (2-3rem)
* Alignment: Center for all content
* Links: White with hover effects (brightness increase)

---

## 5. Color Scheme and Typography

### 5.1 Brand Colors

From `_ereefs-reset-variables.scss`:

**Primary Colors:**

| Color Name | Hex Code | Usage |
|------------|----------|-------|
| eReefs Blue | `#003d5c` | Header, footer, primary buttons |
| eReefs Light Blue | `#0076a8` | Hover states, links |
| eReefs Teal | `#00a0b0` | Accents, progress bars |
| Great Barrier Reef Blue | `#006994` | Secondary elements |

**Neutral Colors:**

| Color Name | Hex Code | Usage |
|------------|----------|-------|
| White | `#ffffff` | Background, text on dark |
| Light Gray | `#f5f5f5` | Card backgrounds, borders |
| Medium Gray | `#cccccc` | Borders, dividers |
| Dark Gray | `#333333` | Body text |

**Status Colors:**

| Color Name | Hex Code | Usage |
|------------|----------|-------|
| Success Green | `#28a745` | Completed jobs, checkmarks |
| Warning Orange | `#ffc107` | Warnings, age indicators |
| Error Red | `#dc3545` | Errors, failed jobs |
| Info Blue | `#17a2b8` | Information messages |

### 5.2 Typography

**Font Family:**

From `_ereefs-reset-variables.scss`:

* **Primary Font:** "Open Sans", "Helvetica Neue", Arial, sans-serif
* **Monospace Font:** "Courier New", Courier, monospace (for code/data)

**Font Sizes:**

| Element | Size | Weight |
|---------|------|--------|
| H1 (Page Title) | 2.5rem | 600 |
| H2 (Section Title) | 2rem | 600 |
| H3 (Subsection) | 1.5rem | 600 |
| Body Text | 1rem | 400 |
| Small Text | 0.875rem | 400 |
| Button Text | 1rem | 600 |

**Line Heights:**

* Body text: 1.6
* Headings: 1.2

---

## 6. Logo Usage Guidelines

### 6.1 eReefs Logo

**File:** `assets/images/eReefs_logo.png`

**Usage:**
* Global header (left side)
* Minimum height: 40px
* Maximum height: 60px
* Maintain aspect ratio
* Clear space: 10px on all sides

**Do:**
* Use on white or dark blue backgrounds
* Maintain original colors
* Link to main eReefs website

**Don't:**
* Distort or skew
* Change colors
* Add effects (shadows, gradients)

### 6.2 Collaborator Logos

**Files:**
* `GBRF-logo.png`
* `CSIRO-logo.png`
* `AIMS-logo.png`
* `QLD-Gov-logo.png`

**Usage:**
* Footer only
* All logos scaled to same height (~60px)
* Maintain aspect ratio
* Equal spacing
* White or transparent background

**Linking:**

Each logo may link to collaborator website:

| Logo | URL |
|------|-----|
| GBRF | `https://www.barrierreef.org/` |
| CSIRO | `https://www.csiro.au/` |
| AIMS | `https://www.aims.gov.au/` |
| QLD Gov | `https://www.qld.gov.au/` |

---

## 7. Responsive Image References

### 7.1 Responsive Images

Use `srcset` for images with high-resolution variants:

**Grid Comparison Map:**

```html
<img 
  src="assets/images/grid-comparison-map-1x.png"
  srcset="assets/images/grid-comparison-map-1x.png 1x, 
          assets/images/grid-comparison-map-2x.png 2x"
  alt="Comparison of GBR1 and GBR4 model grids"
  loading="lazy"
>
```

### 7.2 SVG Images

Use SVG directly for diagrams:

**Extraction Overview:**

```html
<img 
  src="assets/images/extraction-overview.svg"
  alt="Diagram showing extraction process from models to CSV"
  loading="lazy"
>
```

**Benefits of SVG:**
* Scales perfectly at any size
* Small file size
* Sharp on all displays

### 7.3 Video Poster Images

Provide poster images for videos (fallback while loading):

```html
<video controls poster="assets/images/eReefs-overview-snapshot.png">
  <source src="assets/videos/eReefs-overview-800px-800kbps.mp4" type="video/mp4">
  Your browser does not support video playback.
</video>
```

### 7.4 Loading Strategy

**Critical Images:**
* eReefs logo: Load immediately (preload)
* Header background: Load immediately

**Above-the-Fold Images:**
* Landing page hero video: Autoplay (preload)

**Below-the-Fold Images:**
* Use `loading="lazy"` attribute
* Defers loading until user scrolls near image
* Improves initial page load time

```html
<img src="..." alt="..." loading="lazy">
```

### 7.5 Image Optimization

All images should be optimized:

* **PNG:** Use PNG-8 where possible (smaller than PNG-24)
* **JPG:** Quality 80-85 for photos
* **SVG:** Minify SVG files (remove unnecessary metadata)
* **Video:** Use H.264 codec for broad compatibility

**Tools:**
* ImageOptim (Mac)
* TinyPNG (web)
* SVGO (SVG optimization)

---

## 8. Accessibility

### 8.1 Alt Text

All images must have descriptive `alt` attributes:

**Logos:**
```html
<img src="assets/images/eReefs_logo.png" alt="eReefs logo">
<img src="assets/images/AIMS-logo.png" alt="Australian Institute of Marine Science">
```

**Diagrams:**
```html
<img src="assets/images/extraction-overview.svg" 
     alt="Diagram showing extraction process: select sites, choose variables, download data as CSV">
```

**Decorative Images:**

If image is purely decorative, use empty alt:
```html
<img src="background-pattern.png" alt="">
```

### 8.2 Video Accessibility

Provide captions/transcripts for videos with spoken content:

```html
<video controls>
  <source src="video.mp4" type="video/mp4">
  <track kind="captions" src="captions.vtt" srclang="en" label="English">
</video>
```

**Note:** For initial version, videos are visual demonstrations without critical spoken content, so captions are optional.

### 8.3 Color Contrast

Ensure sufficient contrast for text:

* **Normal text:** Minimum 4.5:1 contrast ratio
* **Large text (18pt+):** Minimum 3:1 contrast ratio

Use tools like WebAIM Color Contrast Checker to verify.

---

## Related Documents

* **[01-architecture-overview.md](01-architecture-overview.md)** - System architecture
* **[02-ui-ux-specification.md](02-ui-ux-specification.md)** - UI components using these assets

---

**Navigation:** Return to [00-index.md](00-index.md) for specification overview.
