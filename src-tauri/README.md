# MMVR Desktop Shell

This is the Tauri 2 Windows desktop wrapper for the existing MMVR web frontend.

## Current native capabilities

- Detects common Steam library locations for Blade & Sorcery and BONELAB.
- Checks the standard BONELAB user Mods folder.
- Scans a selected mod folder read-only and reports top-level entries and file sizes.
- Creates an MMVR application-data directory under Windows AppData.

## Safety boundary

The first desktop milestone is intentionally read-only. It does not install, overwrite, move, or delete game files. A later installer must add explicit destination validation, conflict previews, backups, and user confirmation before writing anything.

## Build on Windows

1. Install Node.js LTS and Rust using rustup.
2. From the repository root, run npm install.
3. Run npm run desktop:dev for the desktop development window.
4. Run npm run desktop:build to create Windows installer packages.

The current frontend is served from the repository root. The hosted Vercel site remains separate and unchanged.