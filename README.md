# eReefs Phase 6B - Proof of Concepts

This repository contains proof of concept implementations and technical tests for development consideration in Phase 6b of the eReefs project.

## Purpose

The tools and code in this repository are **experimental prototypes** created to validate technical approaches and test feasibility of various concepts. They are:

- ✅ Suitable for testing and evaluation
- ✅ Used to inform development decisions
- ❌ **NOT production-ready software**
- ❌ **NOT intended for operational use**

## Available Proof of Concepts

### JavaScript Point Extraction Tool

Browser-based tool for extracting oceanographic time-series data from NCI THREDDS OPeNDAP services.

**Features tested:**
- CORS compatibility with NCI THREDDS
- Chunked downloads for large datasets
- Resumable downloads using IndexedDB
- ASCII response parsing

📁 Location: `js-extract-tool/`  
📄 Specification: [js-extract-tool-poc-spec.md](js-extract-tool-poc-spec.md)

### NCI THREDDS CORS Test

Simple test page to verify CORS (Cross-Origin Resource Sharing) functionality with NCI THREDDS OPeNDAP service.

**Purpose:**
- Validate that browser-based applications can fetch data from NCI THREDDS
- Test basic CORS configuration

📁 Location: `nci-thredds-cors-test/`

## Getting Started

To run these proof of concepts locally:

1. Start a local web server in the repository root:
   ```bash
   python -m http.server 8000
   ```

2. Open your browser to:
   ```
   http://localhost:8000
   ```

3. Select a proof of concept from the landing page

## Repository Structure

```
ereefs-phase6b-poc/
├── README.md                           # This file
├── index.html                          # Landing page
├── js-extract-tool/                    # Point extraction tool PoC
│   ├── index.html
│   ├── app.js
│   ├── opendap.js
│   ├── storage.js
│   └── styles.css
├── nci-thredds-cors-test/              # CORS testing tool
│   └── index.html
├── js-extract-tool-poc-spec.md         # Detailed specification
└── nci-thredds-cors-progress.md        # CORS investigation notes
```

## Technology Stack

- Pure JavaScript (no frameworks)
- IndexedDB for client-side persistence
- OPeNDAP ASCII format
- Static HTML/CSS/JS (GitHub Pages compatible)

## Contributing

These are proof of concepts for evaluation purposes. For questions or discussions about Phase 6b development, contact the eReefs team.

## License

Australian Institute of Marine Science - 2026

---

**⚠️ Reminder:** This is experimental code for testing purposes only. Do not use in production environments.
