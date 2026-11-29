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

## Server-side API foundation

The Vercel serverless API foundation is in place:

- `GET /api/health?game=bas|bonelab` reports provider configuration without exposing credentials.
- `GET /api/search?game=bas|bonelab&q=...&source=all|nexus|modio` combines provider search results.
- `GET /api/mod?game=...&source=...&id=...` fetches mod details and available file metadata on demand.
- Shared provider normalization and request helpers are in `api/_lib/providers.js`.

### Required Vercel environment variables (do not add until deployment setup)

- `NEXUS_APPLICATION_API_KEY` — an approved application key appropriate for the app's distribution. Do not put a personal Nexus API key on a shared server.
- `NEXUS_APPLICATION_NAME` — MMVR.
- `NEXUS_APPLICATION_VERSION` — current app version.
- `MODIO_API_KEY` — mod.io read-only API key.
- `MODIO_BAS_GAME_ID` and `MODIO_BONELAB_GAME_ID` — verified mod.io game IDs.
- Optional `MODIO_BAS_API_BASE_URL` and `MODIO_BONELAB_API_BASE_URL` for custom mod.io API hosts.

Provider calls run server-side. Nexus Mods asks developers to identify their application in request headers and requires public-facing applications to follow its registration process; review the [Nexus API acceptable-use policy](https://help.nexusmods.com/article/114-api-acceptable-use-policy). mod.io requires an API key and documents its game-specific API hosts and read-only key access in the [REST API introduction](https://docs.mod.io/restapi/introduction).

The frontend switches to live results when at least one provider is configured. Until credentials and verified game IDs are supplied, the sample catalogue remains active and clearly labelled as preview data.
