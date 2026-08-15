# VLC Playlist Builder

A small Windows desktop app for building **VLC-compatible playlists** from a large local video library.

Scan one or more folders, live-filter matches, **add them to a playlist queue**, refine with more searches, then export the queue as a UTF-8 `.m3u` / `.m3u8` with absolute paths.

## Why it exists

VLC (and many other tools) make it awkward to answer:

> “From this huge library, give me a playlist built from several different searches — not just whatever I’m filtering right now.”

This app is built for that workflow: scan once, search → add to queue → search again → add → save the queue — no rescan required between searches.

## What's new in v1.2.0

- **Playlist queue** — stage multiple searches into an ordered queue, reorder/remove rows, and export *that queue* (never the raw filter view).
- **Add all visible / Add selected**, with duplicate (absolute-path) skipping.
- **VLC display mode** on export — Default / Windowed / Fullscreen via `#EXTVLCOPT` — and the choice is **remembered** between launches.
- Clearer **empty-queue save** handling.

## Features

- **Multi-root scan** with optional recursion per folder (collapsible folder list)
- **Async scanning** so the UI stays responsive on large libraries
- **Live filtering** (case-insensitive filename match; optional full-path match)
- **Playlist queue** — accumulate multiple search batches; reorder / remove before save
- **Export integrity** — Save writes only the **queue**, never the full library or un-added filter hits
- **UTF-8 `.m3u` / `.m3u8`** with **absolute paths** (playlist file can move; media paths stay valid)
- **VLC display mode** on export: Default / Windowed / Fullscreen (`#EXTVLCOPT`)
- **Remembers** last browse folder, last save location, and VLC display mode
- **Dark UI**, minimal menu, portable Windows build target

## Usage

1. **Add folder** — add one or more video roots; toggle **Recursive** as needed.
2. **Scan** — waits for completion; skipped/inaccessible paths are counted, not fatal. Queue is kept across rescans.
3. **Filter** — type in the search box; the results list updates live.
4. **Add all visible** or click rows and **Add selected** — items go into the queue (duplicates skipped).
5. Change the search and add more batches as needed. Reorder or remove queue rows.
6. **VLC display** — choose Default, Windowed, or Fullscreen for playlist items.
7. **Save playlist** — only the **queue** is written.

Open the saved file in [VLC media player](https://www.videolan.org/vlc/).

### VLC note for Windowed / Fullscreen

Those modes write `#EXTVLCOPT` lines. In VLC, enable:

**Tools → Preferences → show All → Playlist → Enable EXTVLCOPT options**

If that preference is off, VLC ignores those lines and uses its normal video settings.

### Absolute paths

Entries use full paths (e.g. `D:\Videos\Cat.mp4`). You can move the playlist file anywhere and playback still works **as long as the video files stay at those paths**. Moving or renaming the media itself will break entries — same as any absolute-path playlist.

## Requirements

- Windows
- [Node.js](https://nodejs.org/) 20+ (for development / building)
- VLC (to play the exported playlists)

## Develop

```bash
npm install
npm run dev
```

### Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Run the Electron app in development |
| `npm test` | Unit tests (filter, queue, scanner, export) |
| `npm run typecheck` | TypeScript checks |
| `npm run build` | Production compile |
| `npm run dist` | Build a portable Windows `.exe` into `release/` |

## Tech stack

- Electron + React + TypeScript (electron-vite)
- Main-process filesystem scan / export
- Renderer live filter + session playlist queue

## Out of scope

This is not a media player or library manager. It does not include in-app playback, metadata editing, cloud sync, or XnView integration. The queue is session-only (not restored after quit).

## License

MIT
