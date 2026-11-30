# MMVR — PCVR Mod Manager

MMVR is a desktop-first mod discovery and library manager for **Blade & Sorcery** and **BONELAB**. The same frontend is used by the hosted website and the Windows desktop app.

## Current features

- Separate Blade & Sorcery and BONELAB workspaces.
- Live Nexus Mods GraphQL search and mod details.
- Live mod.io REST search and mod details.
- Nexus public mod search works without a personal API key. An optional Nexus key is forwarded for endpoints that require it.
- mod.io requires a read-only API key and game ID (Blade & Sorcery: `3852`; BONELAB: `3809` by default).
- Search relevance, typo tolerance, source/category/version/compatibility filters, minimum-match filtering, and sorting.
- Saved mods with multi-select, bulk source-page opening, **Download selected**, and **Download all**.
- Batch downloads request the latest provider file metadata. If a provider does not return a direct downloadable file, MMVR opens that mod's provider page instead. Nexus and some mod.io downloads may still require a logged-in account, premium access, or a manual confirmation on the provider site.
- Collections, recently viewed history, and a Download Center with cached file metadata and refreshable file links.
- Portable JSON library backup and merge import.
- Installed-mod tracker for recording versions, paths, and notes. The tracker does not yet install or uninstall files.
- Tauri 2 Windows desktop shell with Steam game detection and read-only mod-folder scanning.
- Provider request timeouts, stale-request protection, search caching, safe URL normalization, and provider error reporting.

## Live provider integration

The serverless API routes are:

- `GET /api/health?game=bas|bonelab`
- `GET /api/search?game=bas|bonelab&q=...&source=all|nexus|modio`
- `GET /api/mod?game=bas|bonelab&source=nexus|modio&id=...`

Shared provider code is in `lib/providers.js`. Nexus requests use `https://api.nexusmods.com/v2/graphql`; mod.io requests use its per-game REST API host and explicitly request the Windows platform.

### Settings and credentials

Open **Settings** in MMVR:

- Nexus Mods: optional personal API key. Public mod search is available without it.
- mod.io: read-only API key.
- Blade & Sorcery mod.io game ID: `3852`.
- BONELAB mod.io game ID: `3809`.

Personal provider keys are stored in browser `sessionStorage` and sent to the MMVR API in request headers. They are not written to the repository. Game IDs are stored in browser `localStorage`.

The API also accepts optional server-side fallback variables:

- `NEXUS_API_KEY`
- `MODIO_API_KEY`
- `MODIO_BAS_GAME_ID`
- `MODIO_BONELAB_GAME_ID`
- `MODIO_BAS_API_BASE_URL`
- `MODIO_BONELAB_API_BASE_URL`

The health route reports provider availability/configuration; it does not prove that a key is valid. Provider errors are returned by search and detail routes.

Nexus Mods requires public-facing applications to follow its registration and acceptable-use requirements before wider distribution. See the [Nexus API acceptable-use policy](https://help.nexusmods.com/article/114-api-acceptable-use-policy). See the [mod.io REST API documentation](https://docs.mod.io/restapi/introduction) for its API requirements.

## Website deployment

The repository is configured for Vercel's zero-build deployment model:

1. Import `SpoakOf/MMVR` into Vercel.
2. Use the **Other** framework preset.
3. Leave Build Command and Output Directory empty.
4. Deploy the repository root.
5. Test `/api/health?game=bas` and `/api/health?game=bonelab` on the deployed domain.

The current hosted frontend uses `https://mmvr-eight.vercel.app`. Vercel environment variables are optional when each user supplies their own provider keys in Settings.

## Windows desktop build

MMVR uses Tauri 2. The Windows GitHub Actions workflow builds NSIS and MSI installers when desktop files change or when manually dispatched.

Local commands (Node.js and Rust required):

```sh
npm install
npm run desktop:dev
npm run desktop:build
```

The desktop frontend is prepared into `dist/` and points its API requests at the hosted MMVR API. The native PCVR setup panel can detect common Steam library locations and scan detected mod folders. Scanning is read-only; installation, backup, and uninstall operations are not yet enabled.

## Automated checks

Run the JavaScript checks and provider tests with:

```sh
node --check app.js
node --test
```

GitHub Actions runs syntax checks and the provider test suite on pushes and pull requests.
