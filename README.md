# MMVR

MMVR is a PCVR-focused mod discovery and library manager for **Blade & Sorcery** and **BONELAB**.

## Current build

The initial frontend is a static, responsive application with:
- Separate Blade & Sorcery and BONELAB workspaces.
- Black and yellow industrial theme inspired by established mod browsing sites.
- Discover layout with source and category filters.
- Basic fuzzy matching over clearly labelled preview data.
- Per-game saved mods stored in browser localStorage.
- Multi-select saved mods and bulk opening of source pages.
- Collections, search history, and download-link placeholder.

## Important preview-mode note

The current catalogue is demonstration data only. Live Nexus Mods and mod.io search, verified mod metadata, authentication-aware download handling, and direct file-link fetching are not connected yet. The UI must not present preview entries as real mods or claim that a download URL is direct unless the source confirms it.

## Planned architecture

- Static frontend hosted on Vercel.
- Vercel serverless API routes for external provider requests.
- Nexus Mods and mod.io integrations, subject to their API terms and authentication requirements.
- API credentials stored only as Vercel environment variables, never in browser JavaScript.
- Shared components with separate per-game data, filters, and saved libraries.

## Run locally

Open `index.html` in a modern desktop browser. No build step is required for this preview.

## Deployment

Vercel project creation and environment variables will be configured later, when the backend integration phase begins.
