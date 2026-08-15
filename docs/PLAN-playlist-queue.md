# Playlist Queue / Staging — Technical Implementation Plan (V1.2)

> Canonical feature plan for accumulating multiple search batches into a saveable playlist queue.

## Assumptions (locked)

| Topic | Decision |
|-------|----------|
| Queue persistence | **Session-only** (cleared on app quit; not in `electron-store`) |
| Layout | Lower **Playlist queue** pane under results |
| Add | **Add all visible** + **Add selected** (multi-select) |
| Reorder | **Move up / Move down** buttons (no new drag-drop dependency) |
| Rescan | Replaces `library`; **queue is kept** |
| Incremental library merge | **Out of this slice** — Scan still scans full root list and replaces library |

## Data flow

```
roots → scanner → library → filter (visibleResults)
                              ↓ Add visible / selected
                         playlistQueue → Save / export
```

| Stage | Role |
|-------|------|
| `library` | Full scan buffer |
| `visibleResults` | Live filter view only — **not** export source |
| `playlistQueue` | Ordered staged items — **sole** Save input |

## Integrity (V1.2)

Save MUST serialize only a **snapshot of `playlistQueue` at click time**. Never export `library` or `visibleResults` unless those items were explicitly added. Empty queue blocks Save.

## Verification cases

| ID | Case | Expected |
|----|------|----------|
| Q1 | Search A → Add → search B → Add → Save | Union of both adds only |
| Q2 | Add same set twice | Dupes skipped |
| Q3 | Remove row → Save | Removed path absent |
| Q4 | Clear → Save | Blocked |
| Q5 | Empty queue, non-empty visible → Save | Blocked |
| Q6–Q9 | Multi-root, rescan keeps queue, reorder, add selected | Per plan |

## Out of scope

In-app playback, metadata editing, cloud sync, XnView, Regex, relative paths, XSPF, persisting queue across relaunch.
