# Changelog

All notable changes to VLC Playlist Builder. Dates are local (`YYYY-MM-DD`).
Version numbers follow `package.json` (semver).

## [1.2.0] — 2026-08-15

> The **playlist-queue** release. Note: this release was internally drafted
> as "V1.1" during development and shipped as `1.2.0`; there is no `1.1.0`.

### Added
- **Playlist queue** — stage multiple search batches into an ordered queue and
  export *that queue* (never the raw filter view).
- **Add all visible** and **Add selected** to the queue, with
  absolute-path duplicate skipping.
- **Reorder / remove** queue rows (Up / Down / Remove).
- **Clear queue** with an in-app confirm step (no focus-stealing dialogs).
- **VLC display mode** on export: Default / Windowed / Fullscreen via `#EXTVLCOPT`.
- Queue **survives rescan** — re-scanning replaces the library, not the queue.

### Changed
- **Save integrity:** `Save playlist` now snapshots only the playlist queue at
  click time; the live filter view is browse-only.
- **Remembered settings:** last browse folder, last save location, and the
  chosen VLC display mode all persist between launches (`electron-store`).
- Re-assessed `.gitignore` (Windows `Thumbs.db` / `desktop.ini`, coverage, env,
  linter cache; dropped a redundant log line).
- Docs version labels aligned to `1.2.0`; added this changelog.

### Fixed
- Clearer **empty-queue** save error messaging.

## [1.0.2] — 2026-07-26

- Released. Core app: multi-root async scan, live filter, UTF-8 `.m3u`/`.m3u8`
  export, dark one-screen UI, portable Windows build target.

## [1.0.0]
- Initial greenfield scaffold (Electron + React + TypeScript / electron-vite).
