# Findings & Decisions — VLC Playlist Builder V1

## Requirements
- Multi-root scan with optional recursion; configurable video extensions
- Async scan; UI never freezes; progress + skipped counts
- Deduplicate by absolute path
- Skip inaccessible/locked files gracefully
- Case-insensitive live filter on filename; optional full-path match
- **V1:** Export only the visible filtered set (superseded by the V1.2 queue)
- **V1.2:** Export only the **playlist queue** (items explicitly Added); filter is independent
- Refine search and add repeatedly without rescanning; Save from queue
- UTF-8 `.m3u` / `.m3u8` with absolute paths
- Remember last browse + last save folders
- Block empty playlist save with clear error
- Minimalist one-screen UI; portable Windows `.exe` preferred
- **Dark mode only** (V1): charcoal/zinc surfaces, muted text, single restrained accent — no light theme
- Out of scope: playback, metadata edit, XnView, cloud sync

## Research Findings
- Workspace `E:\JavaScript\playlistmaker` is empty (greenfield)
- Electron portable builds via electron-builder `portable` target are a standard fit for JS desktop tools on Windows
- VLC reliably consumes `#EXTM3U` playlists; `.m3u8` signals UTF-8 to many players
- Windows MAX_PATH (260) remains a practical risk unless long-path aware APIs/`\\?\` are used
- Pre-lowercasing `filename`/`path` once at scan time makes live `includes` filtering cheap at 5k–20k rows
- Virtualization (e.g. `@tanstack/react-virtual`) avoids DOM blowups for large result lists

## Technical Decisions
| Decision | Rationale |
|----------|-----------|
| Electron + React + TypeScript | Aligns with JS workspace; strong Windows packaging; clear FS isolation in main |
| Scanner in main process, batched async walk | UI responsiveness; centralize permission/error handling |
| Dual buffers: `library` + `visibleResults` | Filter browse path (V1) |
| Triple path: + `playlistQueue` (V1.2) | Accumulate adds; Save binds only to queue |
| Substring `includes`, not Regex (V1) | Predictable UX; fewer escaping bugs; adequate perf |
| Absolute paths only in M3U (V1) | Dedup identity + VLC path resolution across CWDs |
| Snapshot queue at Save click | Prevents race if user types/adds during export |
| Tauri deferred | Smaller binary attractive later; not default for this JS-first greenfield |
| Dark mode only (V1) | Media-tool aesthetic; fewer theme bugs; user-requested |
| `.cursor/rules/vlc-playlist-builder.mdc` alwaysApply | Keeps integrity + dark UI + out-of-scope in every agent session |

## Issues Encountered
| Issue | Resolution |
|-------|------------|
| Partial mangled ASCII diagram while drafting plan | Rewrote clean data-flow diagram in TECHNICAL_IMPLEMENTATION_PLAN.md |

## Resources
- Full plan: `TECHNICAL_IMPLEMENTATION_PLAN.md`
- Tracking: `task_plan.md`, `progress.md`
- Architecture canvas: `C:\Users\Demonos\.cursor\projects\e-JavaScript-playlistmaker\canvases\vlc-playlist-builder-architecture.canvas.tsx`
- electron-builder portable docs: https://www.electron.build/configuration/win
- M3U overview: https://en.wikipedia.org/wiki/M3U

## Visual/Browser Findings
- None yet (planning session; no UI screenshots)

---
*Update this file after every 2 view/browser/search operations*
