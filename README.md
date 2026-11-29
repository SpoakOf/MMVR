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
- Shared provider normalization and request helpers are in `lib/providers.js`.

### Provider connection and credential handling

Open **Settings** inside MMVR to enter provider credentials:

- mod.io read-only API key.
- The mod.io game ID for Blade & Sorcery.
- The mod.io game ID for BONELAB.

Credentials are kept in browser `sessionStorage`; the two game IDs are kept in browser `localStorage`. The frontend sends the mod.io credential in request headers only when it calls the same-origin API routes. Nexus search and details use public GraphQL v2. The serverless functions use them for that request and do not need provider keys stored as Vercel environment variables. Clearing credentials removes the stored values.

Nexus browsing and mod details use the public Nexus GraphQL v2 endpoint, so no personal Nexus key is stored. Nexus Mods still requires public-facing applications to contact support for application registration; MMVR must follow the [Nexus API acceptable-use policy](https://help.nexusmods.com/article/114-api-acceptable-use-policy) before a wider public release. Requests include application-identification headers. mod.io documents its API key requirements, per-game API hosts, and read-only GET access in the [REST API introduction](https://docs.mod.io/restapi/introduction).

mod.io requests explicitly target the `windows` platform so the catalogue is PCVR-oriented. The BONELAB mod.io game ID is prefilled as `3809`; Blade & Sorcery game ID still needs to be supplied in Settings. Nexus live search is available automatically through GraphQL v2. mod.io results are added when a read-only API key is entered and the Blade & Sorcery game ID is supplied; BONELAB uses the prefilled ID. If the API routes are unavailable or providers return an error, MMVR keeps its sample catalogue clearly labelled as preview data.

Vercel will host the frontend and API routes; provider credentials are not required as shared Vercel environment variables in this per-user credential design.
