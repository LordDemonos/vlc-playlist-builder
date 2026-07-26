# Task Plan: VLC Playlist Builder (V1)

## Goal
Ship a portable Windows desktop tool that asynchronously scans multi-root video libraries, live-filters by search term with no leaky export, and writes UTF-8 `.m3u`/`.m3u8` playlists containing only the currently visible result set.

## Current Phase
Core V1 implemented — ready for UX polish / portable dist (`npm run dist`)

## Phases

### Phase 1: Requirements & Discovery
- [x] Capture core pipeline, filter integrity, export, UX, and out-of-scope constraints
- [x] Document stack recommendation for portable Windows `.exe`
- [x] Record findings in `findings.md`
- **Status:** complete

### Phase 2: Architecture & Data Modeling
- [x] Define Source → Scanner → Filter → Result Set → Export flow
- [x] Specify concurrency model for 1,000–5,000+ file scans
- [x] Define in-memory models and filter algorithm
- [x] Write `TECHNICAL_IMPLEMENTATION_PLAN.md`
- **Status:** complete

### Phase 3: Sprint Roadmap Mapping
- [x] Sprint 1: Core Scanning & Basic Filtering (Engine)
- [x] Sprint 2: UI & Live Filtering (Shell)
- [x] Sprint 3: Playlist Export & Persistence (Output)
- [x] Sprint 4: Polish, UX, Portable Build (Finish)
- **Status:** complete

### Phase 4: Success Criteria & Risk Analysis
- [x] Define verification matrix including Hidden Filter test
- [x] Define 5,000+ file stress test
- [x] Document UTF-8 / long-path / locked-folder risks and mitigations
- **Status:** complete

### Phase 5: Delivery
- [x] Persist plan in repo planning files
- [x] Publish architecture canvas for side-by-side review
- [ ] Await user approval to begin Sprint 1 implementation
- **Status:** complete

## Implementation Sprints (post-approval)

### Sprint 1 — Engine
Scan roots, recurse, extension filter, dedupe by absolute path, skip inaccessible entries, async progress, baseline filter API.

### Sprint 2 — Shell
Single-screen UI: roots, search, match-path toggle, virtualized results, live filter, status (scanned / matched / skipped).

### Sprint 3 — Output
Export visible set only to UTF-8 `.m3u`/`.m3u8`, empty-save guard, remember browse/save folders.

### Sprint 4 — Finish
Debounce, cancel-in-flight scan, long-path/UTF-8 hardening, portable single-exe packaging, verification suite.

## Key Questions
1. Preferred stack: Electron + React + TypeScript (fits this JS workspace) vs Tauri (smaller binary)? → **Default: Electron + React + TypeScript**; Tauri noted as size alternative.
2. Relative playlist paths in V1? → **No — absolute paths only** (requirement).
3. Regex search in V1? → **No — case-insensitive substring (`includes`)**; simpler, predictable, fast enough for 5k–50k entries.

## Decisions Made
| Decision | Rationale |
|----------|-----------|
| Electron + React + TypeScript | Matches `playlistmaker` JS workspace; mature portable Windows packaging; clear main/renderer isolation for FS work |
| Scanner runs in Electron main (or worker), never on UI thread | Keeps UI responsive during large scans |
| Dual stores: `library[]` (immutable scan) + `visibleResults[]` (filtered view) | Enforces integrity: export binds only to `visibleResults` |
| `String.prototype.includes` after `toLocaleLowerCase()` | Fast, case-insensitive, no Regex footguns for V1 |
| Absolute paths as identity + M3U entries | Dedup + VLC reliability across drives |
| `electron-store` (or JSON next to exe) for last folders | Portable persistence without registry dependency |
| Virtualized results list | Handles thousands of rows without DOM freeze |
| Dark mode only (V1) | User-requested media-tool aesthetic; avoid dual-theme scope |
| `.cursor/rules/vlc-playlist-builder.mdc` alwaysApply | Keep integrity + dark UI + out-of-scope in every session |

## Errors Encountered
| Error | Attempt | Resolution |
|-------|---------|------------|
| — | — | None yet (planning only) |

## Notes
- Full architecture, data model, sprints, tests, and risks live in `TECHNICAL_IMPLEMENTATION_PLAN.md`.
- Do not start Sprint 1 until user explicitly requests implementation.
- Re-read this plan before any coding decision that touches scan, filter, or export.
