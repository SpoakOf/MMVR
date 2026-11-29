# MMVR — PCVR Mod Manager

A desktop-first mod discovery and personal library manager for **Blade & Sorcery** and **BONELAB**.

## Current frontend build

- Separate workspaces and saved libraries for both games.
- Black and yellow industrial theme with a Nexus-inspired, information-dense browsing layout.
- Search interface with fuzzy matching, typo tolerance, and starter synonym expansion.
- Source filters for Nexus Mods and mod.io.
- Category, relevance threshold, and sorting filters.
- Mod detail modal and source-page opening.
- Saved mods, multi-select, select-all, and bulk source-link opening.
- Collections, recently viewed history, and a download-center placeholder.
- Browser-local persistence using localStorage.
- Responsive desktop-first layout.

## Preview data warning

The catalogue currently contains **demonstration entries only**. They are not live mods and their counts are illustrative. The provider APIs are not yet connected. The application must not label a provider landing page as a direct file download.

## Planned integrations

1. Nexus Mods API for supported game search, details, files, and download metadata, subject to API access and authentication.
2. mod.io API for game search, mod details, and available file metadata.
3. Unified ranking across providers, with source-aware relevance and deduplication.
4. Verified download handling that distinguishes direct file URLs, provider download pages, and unavailable links.

API credentials will be stored as server-side Vercel environment variables. They must never be embedded in browser JavaScript or committed to this repository.

## Project structure

- `index.html` — application shell
- `styles.css` — theme and responsive layout
- `app.js` — frontend state, search, library, and interactions

## Run locally

Open `index.html` in a modern browser. No build step is required for this static preview.

## Deployment

Do not configure Vercel yet. Vercel project setup and environment variables will happen when the server-side provider API phase is ready.
