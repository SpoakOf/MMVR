# MMVR — PCVR Mod Manager

A desktop-first mod discovery and personal library manager for **Blade & Sorcery** and **BONELAB**.

## Current build

- Separate Blade & Sorcery and BONELAB workspaces.
- Black/yellow desktop interface with source, category, relevance, and sort filters.
- Fuzzy search with typo tolerance and synonym expansion.
- Authenticated Nexus Mods GraphQL search and mod.io REST search API routes.
- Provider detail lookups with file versions, sizes, categories, primary-file labels, and cautious direct-download handling.
- Mod detail panels identify the correct game workspace and safely handle missing update dates, versions, and descriptions.
- mod.io requests target Windows platform for the PCVR-focused catalogue.
- Per-browser Nexus Mods and mod.io API key settings; credentials are session-only and sent in request headers, never committed to GitHub.
- Saved mods, bulk source-page opening, and independent per-game libraries.
- Installed-mod tracking per game, with recorded version, install path, notes, enabled/disabled status, and possible duplicate detection. The browser tracker does not yet install, uninstall, or inspect local game files; native desktop integration is planned.
- Installed-mod records are included in portable JSON library backups.
- Initial Tauri 2 Windows desktop shell with Steam game detection and read-only mod-folder scanning.
- Portable JSON library backups: export both game libraries, collections, browsing history, and file metadata; import merges records without deleting existing data. Provider credentials and temporary direct-download URLs are excluded.
- Functional collections: create, assign selected saved mods, open a collection, inspect its contents, and remove members.
- Recently viewed source history.
- Download center that remembers provider file records, versions, sizes, direct-link status, and provider-page fallbacks after opening a live mod's details.
- Browser-local persistence for saved mods, collections, history, and cached file records.
- Provider search cache (45-second per-query lifetime), request timeouts, stale-request protection, and clearer provider/API error feedback.
- Sample cards remain clearly labelled as preview data when no provider is connected.
- Automated Node.js tests cover provider text/date/URL normalization and relevance ranking.
- GitHub Actions checks JavaScript syntax and runs the provider test suite on pushes and pull requests.

## Website and desktop app

MMVR is being built as one shared application that can ship in two forms: a hosted website and a native Windows desktop app. The planned desktop client uses Tauri to package the same frontend rather than maintaining a separate UI. Both versions will use the same provider API and saved-library data model; desktop-specific work will add Windows packaging, app icons, installer updates, and optional local game-folder detection. The API can be pointed at a hosted origin through `window.MMVR_API_BASE_URL`, and its CORS allowlist is preconfigured for the Tauri desktop origin. The desktop wrapper will be added after the shared web/API behavior is stable.

## Provider setup

Open MMVR Settings to add your own Nexus Mods public GraphQL mod search is available without a personal API key. An optional Nexus API key may be supplied for endpoints that require account access. The mod.io API key is required for mod.io listings.nly API key, and mod.io game IDs. The BONELAB game ID is prefilled; add the Blade & Sorcery game ID when you have confirmed it from mod.io. Nexus GraphQL requests are authenticated with the user-provided key.

The API routes are:

- `GET /api/health?game=bas|bonelab`
- `GET /api/search?game=bas|bonelab&q=...&source=all|nexus|modio`
- `GET /api/mod?game=bas|bonelab&source=nexus|modio&id=...`

Shared provider normalization and request helpers are in `lib/providers.js`. Provider keys are not stored as shared Vercel environment variables; both keys are held in browser session storage and passed only with same-origin API requests. Clear the credentials in Settings when finished.

Nexus Mods requires public-facing applications to follow its registration and acceptable-use requirements before wider distribution. Review the [Nexus API acceptable-use policy](https://help.nexusmods.com/article/114-api-acceptable-use-policy). mod.io API usage is documented in the [REST API introduction](https://docs.mod.io/restapi/introduction).

## Run locally

Open `index.html` in a modern browser for the static preview. Provider-backed search and detail routes require a serverless-function runtime; opening the HTML file directly does not run the `/api` routes.

## Automated checks

The repository includes a dependency-free Node.js test suite. Run `node --test` with Node.js 20 or newer. GitHub Actions also runs `node --check` against the frontend and API JavaScript files on pushes and pull requests.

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

- Nexus Mods public GraphQL mod search is available without a personal API key. An optional Nexus API key may be supplied for endpoints that require account access. The mod.io API key is required for mod.io listings.nal key for testing/personal use).
- mod.io read-only API key.
- The mod.io game ID for Blade & Sorcery.
- The mod.io game ID for BONELAB.

Credentials are kept in browser `sessionStorage`; the two game IDs are kept in browser `localStorage`. The frontend sends both provider credentials in request headers only when it calls the same-origin API routes. The serverless functions use them for that request and do not need provider keys stored as Vercel environment variables. Clearing credentials removes the stored values.

Nexus browsing and mod details use the Nexus GraphQL v2 endpoint with the user-provided API key in the `apikey` request header. Personal API keys are suitable only for development/testing or personal use. Nexus Mods requires public-facing applications to contact support for application registration; MMVR must follow the [Nexus API acceptable-use policy](https://help.nexusmods.com/article/114-api-acceptable-use-policy) before a wider public release. Requests include application-identification headers. mod.io documents its API key requirements, per-game API hosts, and read-only GET access in the [REST API introduction](https://docs.mod.io/restapi/introduction).

mod.io requests explicitly target the `windows` platform so the catalogue is PCVR-oriented. The BONELAB mod.io game ID is prefilled as `3809`; Blade & Sorcery game ID still needs to be supplied in Settings. Nexus live search is enabled after a Nexus API key is entered in Settings. mod.io results are added when a read-only API key is entered and the Blade & Sorcery game ID is supplied; BONELAB uses the prefilled ID. If the API routes are unavailable or providers return an error, MMVR keeps its sample catalogue clearly labelled as preview data.

Vercel will host the frontend and API routes; provider credentials are not required as shared Vercel environment variables in this per-user credential design.


## Deploy to Vercel

MMVR is configured for Vercel's zero-build deployment model: the root HTML/CSS/JavaScript files are served as static assets, and files in `api/` become Node.js serverless functions. No framework preset, build command, or output directory is required.

1. Import `SpoakOf/MMVR` into Vercel and keep the production branch set to the repository's default branch.
2. Use the **Other** framework preset (or leave the detected no-framework setting), with Build Command and Output Directory left empty.
3. Deploy. The public site and API routes should deploy together.
4. After deployment, open `https://YOUR-DOMAIN/api/health?game=bonelab`. A valid response is JSON containing `app: "MMVR"` and provider configuration status. The Blade & Sorcery health route is `/api/health?game=bas`.

### Optional Vercel environment variables

Set these under Project Settings → Environment Variables, then redeploy after changing them:

| Variable | Purpose |
| --- | --- |
| `NEXUS_API_KEY` | Server-side fallback Nexus Mods public GraphQL mod search is available without a personal API key. An optional Nexus API key may be supplied for endpoints that require account access. The mod.io API key is required for mod.io listings.n also enter a personal key in MMVR Settings. |
| `MODIO_API_KEY` | Server-side fallback mod.io API key. A user can also enter a personal key in MMVR Settings. |
| `MODIO_BAS_GAME_ID` | mod.io game ID for Blade & Sorcery. |
| `MODIO_BONELAB_GAME_ID` | Optional mod.io game ID override for BONELAB; defaults to `3809`. |
| `MODIO_BAS_API_BASE_URL` | Optional custom mod.io API base URL for Blade & Sorcery. |
| `MODIO_BONELAB_API_BASE_URL` | Optional custom mod.io API base URL for BONELAB. |

Do not prefix private keys with `VITE_`, `NEXT_PUBLIC_`, or any other browser-exposed variable prefix. Keep secrets in Vercel's server-side environment variables. The browser Settings keys are session-only and are sent to the same-origin API in request headers.

### Deployment smoke test

- `/api/health?game=bas` returns HTTP 200 JSON.
- `/api/health?game=bonelab` returns HTTP 200 JSON.
- `/api/search?game=bonelab&q=map` returns JSON (provider results require valid credentials).
- `/api/mod?game=bonelab&source=modio&id=123` rejects invalid/unconfigured requests safely; use a real provider mod ID to test a live detail lookup.
- The browser loads `index.html`, `styles.css`, and `app.js` without missing-file errors.

The health route reports whether providers are configured; it does not prove that credentials are valid. Live provider search and detail lookups must be tested after deployment with valid keys.
