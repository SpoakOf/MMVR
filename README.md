# MMVR — PCVR Mod Manager

A desktop-first mod discovery and personal library manager for **Blade & Sorcery** and **BONELAB**.

## Current build

- Separate Blade & Sorcery and BONELAB workspaces.
- Black/yellow desktop interface with source, category, relevance, and sort filters.
- Fuzzy search with typo tolerance and synonym expansion.
- Live Nexus Mods public GraphQL search and mod.io REST search API routes.
- Provider detail lookups with available file metadata and cautious direct-download handling.
- mod.io requests target Windows platform for the PCVR-focused catalogue.
- Per-browser mod.io key and game ID settings; credentials are sent in request headers and are not committed to GitHub.
- Saved mods, bulk source-page opening, and independent per-game libraries.
- Functional collections: create, assign selected saved mods, open a collection, inspect its contents, and remove members.
- Recently viewed source history.
- Download center that remembers provider file records, versions, sizes, direct-link status, and provider-page fallbacks after opening a live mod's details.
- Browser-local persistence for saved mods, collections, history, and cached file records.
- Sample cards remain clearly labelled as preview data when no provider is connected.

## Website and desktop app

MMVR is being built as one shared application that can ship in two forms: a hosted website and a native Windows desktop app. The planned desktop client uses Tauri to package the same frontend rather than maintaining a separate UI. Both versions will use the same provider API and saved-library data model; desktop-specific work will add Windows packaging, app icons, installer updates, and optional local game-folder detection. The desktop wrapper will be added after the shared web/API behavior is stable.

## Provider setup

Open MMVR Settings to add a mod.io read-only API key and game IDs. The BONELAB game ID is prefilled; add the Blade & Sorcery game ID when you have confirmed it from mod.io. Nexus browsing uses the public GraphQL search route and does not require a personal API key in this build.

The API routes are:

- `GET /api/health?game=bas|bonelab`
- `GET /api/search?game=bas|bonelab&q=...&source=all|nexus|modio`
- `GET /api/mod?game=bas|bonelab&source=nexus|modio&id=...`

Shared provider normalization and request helpers are in `lib/providers.js`. Provider keys are not stored as shared Vercel environment variables; the mod.io key is held in browser session storage and passed only with same-origin API requests. Clear the credentials in Settings when finished.

Nexus Mods requires public-facing applications to follow its registration and acceptable-use requirements before wider distribution. Review the [Nexus API acceptable-use policy](https://help.nexusmods.com/article/114-api-acceptable-use-policy). mod.io API usage is documented in the [REST API introduction](https://docs.mod.io/restapi/introduction).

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
