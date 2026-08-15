# Task Plan: VLC Playlist Builder

## Goal
Ship a portable Windows desktop tool that scans multi-root video libraries, live-filters results, accumulates matches into a playlist queue, and exports UTF-8 `.m3u`/`.m3u8` from that queue only.

## Current Phase
V1.2 Playlist Queue — complete

## Phases

### V1 — Core (complete)
- [x] Async multi-root scan, live filter, M3U export, dark UI, portable build target
- **Status:** complete

### V1.2 — Playlist Queue
- [x] Persist plan in `docs/PLAN-playlist-queue.md`
- [x] Queue engine (`playlistQueue.ts` + tests)
- [x] UI: selection, queue pane, collapsible roots, Save from queue
- [x] Integrity docs/rules/README update
- **Status:** complete

## Decisions Made
| Decision | Rationale |
|----------|-----------|
| Save = `playlistQueue` snapshot | Accumulate multiple searches; filter is browse-only |
| Session-only queue | Simpler; avoids stale persisted playlists |
| Add all visible + Add selected | Matches “batch then refine” workflow |
| Queue survives rescan | Multi-folder iterate without losing staged items |

## Notes
- Feature plan: `docs/PLAN-playlist-queue.md`
- V1 architecture: `TECHNICAL_IMPLEMENTATION_PLAN.md`
