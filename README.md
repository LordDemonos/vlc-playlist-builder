# VLC Playlist Builder

A small Windows desktop app for building **VLC-compatible playlists** from a large local video library.

Scan one or more folders, type a search term, and export **only the videos currently shown in the filtered list** as a UTF-8 `.m3u` / `.m3u8` playlist with absolute paths.

## Why it exists

VLC (and many other tools) make it awkward to answer:

> “From this huge library, give me a playlist of *only* the files that match what I’m searching for right now.”

This app is built for that workflow: scan once, refine the search, save; change the search, save again — no rescan required.

## Features

- **Multi-root scan** with optional recursion per folder
- **Async scanning** so the UI stays responsive on large libraries
- **Live filtering** (case-insensitive filename match; optional full-path match)
- **Export integrity** — Save writes only the visible filtered set, never the full library by accident
- **UTF-8 `.m3u` / `.m3u8`** with **absolute paths** (playlist file can move; media paths stay valid)
- **VLC display mode** on export: Default / Windowed / Fullscreen (`#EXTVLCOPT`)
- **Remembers** last browse folder and last save location
- **Dark UI**, minimal menu, portable Windows build target

## Usage

1. **Add folder** — add one or more video roots; toggle **Recursive** as needed.
2. **Scan** — waits for completion; skipped/inaccessible paths are counted, not fatal.
3. **Filter** — type in the search box; the results list updates live.
4. **VLC display** — choose Default, Windowed, or Fullscreen for playlist items.
5. **Save playlist** — only the rows currently shown are written.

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
| `npm test` | Unit tests (filter, scanner, export) |
| `npm run typecheck` | TypeScript checks |
| `npm run build` | Production compile |
| `npm run dist` | Build a portable Windows `.exe` into `release/` |

## Tech stack

- Electron + React + TypeScript (electron-vite)
- Main-process filesystem scan / export
- Renderer-only live filter over the in-memory library

## Out of scope

This is not a media player or library manager. It does not include in-app playback, metadata editing, cloud sync, or XnView integration.

## License

MIT
