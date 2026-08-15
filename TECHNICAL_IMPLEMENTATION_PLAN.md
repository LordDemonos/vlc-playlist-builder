# VLC Playlist Builder — Technical Implementation Plan (V1)

**Role:** Senior Software Architect (Desktop Tooling & UX)  
**Product:** Portable Windows tool to scan video libraries, live-filter matches, and export VLC-compatible playlists  
**Primary constraint:** Export must never leak unfiltered/hidden library entries  

---

## 1. System Architecture

### 1.1 High-level data flow

```
Sources (N roots ± recurse)
    → Scanner (async walk + ext filter + dedupe + skip accounting)
    → library[] (full immutable scan buffer)
    → Filter (live query + optional path match)
    → visibleResults[] (UI list = sole export source of truth)
    → Export (UTF-8 .m3u / .m3u8, absolute paths)

library[] survives query changes (Type A → Save → Type B → Save, no rescan).
```

| Stage | Responsibility |
|-------|----------------|
| **Source** | Ordered list of root folders; per-root recurse flag; shared video-extension allowlist |
| **Scanner** | Async directory walk; skip inaccessible paths; emit progress; build deduped `library[]` |
| **Filter** | Pure function over `library[]` + query + match options → `visibleResults[]` |
| **Result Set** | Exactly what the UI list shows; sole input to Save/Export |
| **Export** | Serialize `visibleResults` to UTF-8 M3U; refuse empty sets |

### 1.2 Process / module layout (Electron)

| Process | Modules | Notes |
|---------|---------|-------|
| **Main** | `scanner`, `export`, `settings`, IPC handlers | Owns all filesystem I/O |
| **Renderer** | React UI: roots, search, results, actions | No direct FS access |
| **Preload** | Typed IPC bridge | Narrow API surface |

Recommended package layout:

```
src/
  main/
    scanner.ts          # async walk, progress, skip accounting
    exportM3u.ts        # UTF-8 playlist writer
    settings.ts         # last browse/save folders, extensions
    ipc.ts
    main.ts
  preload/
    api.ts
  renderer/
    App.tsx             # single-screen shell
    components/
      RootList.tsx
      SearchBar.tsx
      ResultsList.tsx   # virtualized
      StatusBar.tsx
      ActionBar.tsx
    state/
      libraryStore.ts   # library + scan status
      filterStore.ts    # query, options, visibleResults
    lib/
      filter.ts         # pure filter (unit-tested)
      pathUtils.ts
  shared/
    types.ts
    extensions.ts
```

### 1.3 Concurrency model (UI stays responsive at 1,000+ files)

**Principle:** Never walk the filesystem on the renderer thread. Never block the main process event loop with a tight synchronous recursion.

| Concern | Approach |
|---------|----------|
| Directory walk | `fs.promises` + iterative BFS/stack; yield to event loop every N entries (`setImmediate` / batch) |
| Progress | Main → renderer IPC: `{ scanned, matchedHint?, skipped, currentRoot }` throttled (~10–20 Hz) |
| Cancellation | `AbortController` / generation token; discard stale scan results if a newer scan starts |
| Filtering | Pure CPU on renderer (or shared worker if profiles show jank > ~16ms at 50k items). V1: debounce 100–150ms on the UI thread after `toLocaleLowerCase` index fields |
| Export | Main process write; short async operation; disable Save button while writing |
| Deduplication | `Set<string>` of normalized absolute paths during scan |

**Scan algorithm (sketch):**

1. Normalize roots → absolute, unique, existing directories.
2. For each root: push onto stack with recurse policy.
3. Pop directory → `readdir` with `withFileTypes`.
4. On `EACCES` / `EPERM` / `ENOENT` / locked: increment `skipped`, continue.
5. File with allowed extension → resolve absolute path → if not in `seen`, push `MediaItem`.
6. Directory + recurse → enqueue children.
7. Emit progress batches; on complete, send full `library[]` (or stream chunks if memory profiling requires it).

**UI contract during scan:** Search may run against partial library as chunks arrive *or* wait until scan completes. V1 recommendation: **filter against growing library** (progressive results) with a clear “Scanning…” state so perceived performance stays high.

---

## 2. Data Modeling

### 2.1 Core types

```ts
/** Immutable snapshot of one video file discovered by the scanner. */
export type MediaItem = {
  /** Absolute, normalized path — unique identity for dedupe + M3U line */
  path: string;
  /** Basename including extension (e.g. "Vacation.mp4") */
  filename: string;
  /** Precomputed lowercase filename for fast contains() */
  filenameLower: string;
  /** Precomputed lowercase full path for optional path matching */
  pathLower: string;
  /** Root that produced this entry (for UI grouping / debugging) */
  rootId: string;
};

export type ScanRoot = {
  id: string;
  path: string;
  recursive: boolean;
};

export type ScanProgress = {
  scannedFiles: number;
  skipped: number;
  uniqueKept: number;
  currentPath?: string;
  phase: "idle" | "scanning" | "complete" | "cancelled" | "error";
};

export type FilterOptions = {
  /** Case-insensitive substring against filename (always on) */
  query: string;
  /** When true, also match against full absolute path */
  matchFullPath: boolean;
};

export type AppSettings = {
  lastBrowseFolder: string | null;
  lastSaveFolder: string | null;
  videoExtensions: string[]; // e.g. [".mp4", ".mkv", ".avi", ".mov", ".wmv", ".webm", ".m4v"]
};

/** Export MUST accept this type only — never MediaItem[] from the full library. */
export type VisibleResultSet = readonly MediaItem[];
```

### 2.2 In-memory stores

| Store | Contents | Mutated by | Consumed by |
|-------|----------|------------|-------------|
| `library` | Full deduped scan result | Scanner (replace on new scan) | Filter |
| `visibleResults` | Filtered view | Filter (recompute on query/options/library change) | Results UI **and** Export |
| `scanProgress` | Counters + phase | Scanner | Status bar |
| `settings` | Persistence fields | Settings load/save | Folder dialogs, extensions |

**Integrity rule (non-negotiable):**

```ts
// ONLY legal export entry point
async function savePlaylist(visible: VisibleResultSet, dest: string) {
  if (visible.length === 0) throw new EmptyPlaylistError();
  await writeM3u(dest, visible); // iterates `visible` only
}
```

UI Save button → reads `visibleResults` from filter store → IPC `export:save` with that array (or indices into library **only if** those indices are derived from the same visible set). Prefer passing the visible path list explicitly so a stale library reference cannot widen the export.

### 2.3 Filtering logic

| Choice | Decision |
|--------|----------|
| Algorithm | Case-insensitive **substring** via `includes` on pre-lowercased fields |
| Regex | **Out of V1** (escape/perf/UX complexity) |
| Empty query | Show entire `library` (user may export all scanned videos) |
| Non-empty query | Keep items where `filenameLower.includes(q)` OR (`matchFullPath` && `pathLower.includes(q)`) |
| Live update | Debounced input (100–150ms); immediate recompute on toggle |

```ts
export function filterLibrary(
  library: readonly MediaItem[],
  { query, matchFullPath }: FilterOptions
): MediaItem[] {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return library.slice(); // still a distinct array; export uses this view

  return library.filter((item) => {
    if (item.filenameLower.includes(q)) return true;
    if (matchFullPath && item.pathLower.includes(q)) return true;
    return false;
  });
}
```

**Stateful filtering:** `library` survives query changes. Flow `Type "cat" → Save → Type "dog" → Save` never requires a rescan.

---

## 3. Implementation Roadmap (4 Sprints)

### Sprint 1 — Core Scanning & Basic Filtering (The Engine)

**Goal:** Headless-capable engine with tests; no polished UI required.

| # | Work item | Requirement covered |
|---|-----------|---------------------|
| 1.1 | Scaffold Electron + TypeScript + Vite (or electron-vite) | Delivery foundation |
| 1.2 | `MediaItem` / `ScanRoot` / progress types in `shared/` | Data modeling |
| 1.3 | Configurable extension allowlist (default video set) | Scan filter by extension |
| 1.4 | Multi-root scanner with optional recursion | Multiple roots ± recurse |
| 1.5 | Absolute-path dedupe via `Set` | Deduplication |
| 1.6 | Graceful skip of inaccessible/locked paths + `skipped` counter | Error handling |
| 1.7 | Async batched walk + progress events | Large libraries, non-blocking |
| 1.8 | Scan cancellation / generation token | Concurrency hygiene |
| 1.9 | Pure `filterLibrary()` + unit tests | Match strategy + integrity foundation |
| 1.10 | CLI or main-process smoke harness: scan folder → print counts | Verification hook |

**Exit criteria:** Scan 1k+ fixture tree without freezing Node; skipped > 0 on a locked fixture; filter unit tests green.

---

### Sprint 2 — UI Development & Live Filtering (The Shell)

**Goal:** One-screen minimalist **dark-mode** UI wired to the engine.

| # | Work item | Requirement covered |
|---|-----------|---------------------|
| 2.1 | Single window layout: Roots / Search / Results / Actions | Minimalist one-screen UX |
| 2.1a | Dark theme tokens (CSS variables): charcoal/zinc bg, muted text, one accent | Dark mode aesthetic |
| 2.2 | Add/remove roots, recurse checkbox, browse folder dialog | Source inputs |
| 2.3 | Scan button + progress (files scanned, skipped, kept) | Progress indicators |
| 2.4 | Search box with live debounced filtering | Live filtering |
| 2.5 | “Match full path” toggle | Path match option |
| 2.6 | Virtualized results list (filename primary, path secondary) | Large result sets |
| 2.7 | Status line: `Library: N · Showing: M · Skipped: S` | Transparency |
| 2.8 | Wire Save button to `visibleResults` only (stub writer OK) | Integrity constraint (UI binding) |
| 2.9 | Disable destructive/confusing actions while scanning as needed | Responsiveness UX |
| 2.10 | Native window chrome / background matches dark app shell | Dark mode aesthetic |

**Exit criteria:** Typing updates the list without rescan; Showing count always equals list length.

---

### Sprint 3 — Playlist Export & Persistence (The Output)

**Goal:** Production export path + remembered folders.

| # | Work item | Requirement covered |
|---|-----------|---------------------|
| 3.1 | UTF-8 `.m3u` / `.m3u8` writer (`#EXTM3U` header optional but recommended) | Format |
| 3.2 | Absolute path lines (default / only mode in V1) | Pathing |
| 3.3 | Export IPC accepts `VisibleResultSet` only; main never re-filters library | Integrity constraint |
| 3.4 | Reject empty visible set with clear modal/toast error | Validation |
| 3.5 | Persist `lastBrowseFolder` + `lastSaveFolder` | Persistence |
| 3.6 | Save dialog default directory = last save location | Persistence UX |
| 3.7 | Integration test: filter → export → parse file → assert path set equality | Hidden Filter test automation |
| 3.8 | Stateful filter demo path: two saves, different queries, same library | Stateful filtering |

**M3U shape (V1):**

```m3u
#EXTM3U
#EXTINF:-1,Vacation Cat.mp4
D:\Videos\Animals\Vacation Cat.mp4
```

Encoding: UTF-8 **with BOM optional**; prefer UTF-8 without BOM for `.m3u8`, and ensure VLC on Windows reads non-ASCII paths (verify with accented / CJK fixtures).

**Exit criteria:** Empty save blocked; Hidden Filter test passes; folders remembered across restart.

---

### Sprint 4 — Polish, UX Refinements & Portable Build (The Finish)

**Goal:** Reliable portable `.exe` and hardening.

| # | Work item | Requirement covered |
|---|-----------|---------------------|
| 4.1 | Long-path support (`\\?\` prefix where needed) | Windows path limits |
| 4.2 | Normalize Unicode paths; round-trip non-ASCII in M3U | UTF-8 integrity |
| 4.3 | Keyboard focus order, clear empty states, error copy | UX polish |
| 4.4 | Confirm overwrite on existing playlist file | Safe output |
| 4.5 | electron-builder portable target (`portable` Windows) | Portable `.exe` |
| 4.6 | Stress test script/fixture (5,000+ files) + perf budget | Stress test |
| 4.7 | Full verification matrix (section 4) signed off | Success criteria |
| 4.8 | README: how to scan, filter, save, open in VLC | Delivery |

**Out of scope (explicit non-work):** in-app playback, metadata editing, XnView, cloud sync.

**Exit criteria:** Portable exe runs on clean Windows machine; stress + integrity tests documented green.

---

## 4. Success Criteria & Verification

### 4.1 Functional test matrix

| ID | Test | Steps | Expected |
|----|------|-------|----------|
| T1 | Multi-root scan | Add 2 roots (one recursive, one not) | Only intended trees appear; cross-root dupes collapsed |
| T2 | Extension filter | Mix `.mp4`, `.txt`, `.jpg` | Only configured video extensions kept |
| T3 | Skip inaccessible | Include locked/ACL-denied folder | Scan completes; Skipped ≥ 1; no crash |
| T4 | Live filter | Type characters slowly | List updates each debounce; no rescan |
| T5 | Path toggle | Query matches folder segment only | Off → 0 hits; On → hits |
| T6 | **Hidden Filter** | Library has Cat + Dog; search `Cat`; Save | `.m3u` contains **only** Cat paths; zero Dog lines |
| T7 | Empty save | Clear query that matches nothing (or impossible term) → Save | Error: cannot save empty playlist; no file written |
| T8 | Stateful refine | Search A → Save A → Search B → Save B | Both files correct; no rescan required |
| T9 | Persistence | Set browse/save dirs → restart | Dialogs reopen at last locations |
| T10 | UTF-8 names | File `café_猫.mp4` in library → filter → save → open in VLC | Entry present and playable |
| T11 | Dedup | Same file via two roots / junction | Single entry in library and export |

### 4.2 Hidden Filter test (critical)

```
Arrange: library = [Cat.mp4, Dog.mp4, Catalog.mp4]
Act:     query = "cat" (case-insensitive) → visible = [Cat.mp4, Catalog.mp4]
Act:     Save → playlist.m3u
Assert:  parsed paths == visible paths (set equality)
Assert:  Dog.mp4 ∉ file
Assert:  export API was not invoked with library reference
```

Automate by writing the file and parsing lines that are non-empty and not `#` comments.

### 4.3 Stress test (5,000+ files)

| Metric | Budget (V1 targets) |
|--------|---------------------|
| Fixture size | ≥ 5,000 video-extension files across nested dirs |
| UI thread | Window remains interactive (drag, type) during scan |
| Progress | Updates at least every 500ms while scanning |
| Scan complete | Completes without crash; Skipped accounted |
| Filter keystroke | Debounced filter over full library ≤ 100ms on mid-tier CPU for 5k (stretch: 20k) |
| Export 5k lines | Completes < 2s on SSD |

---

## 5. Risk Analysis

### 5.1 Non-ASCII / encoding

| Risk | Impact | Mitigation |
|------|--------|------------|
| M3U written as system ANSI | VLC fails on `é`, CJK, etc. | Always `fs.writeFile(..., { encoding: "utf8" })`; prefer `.m3u8` in docs |
| NFC vs NFD path mismatch | Missed filter matches / dupes | Normalize with `path` resolution + Unicode NFC for identity keys |
| Renderer/main string mismatch | Wrong export set | Pass explicit path strings over IPC; round-trip test with non-ASCII |

### 5.2 Long paths (Windows)

| Risk | Impact | Mitigation |
|------|--------|------------|
| Paths > 260 chars without long-path aware APIs | Silent skip or throw | Enable longPathAware in manifest; use `\\?\` normalized absolutes in main when needed |
| Some Node versions / APIs still fail | Inflated Skipped count | Surface last skip reason in log/tooltip for diagnosis |
| M3U consumers and long paths | VLC may still struggle | Document limitation; still emit absolute path faithfully |

### 5.3 Locked / changing filesystem

| Risk | Impact | Mitigation |
|------|--------|------------|
| Folder locked by another process | Crash if unhandled | Per-entry try/catch; continue; increment Skipped |
| Files deleted mid-scan | Transient errors | Treat as skip; never abort whole scan |
| Roots removed mid-session | Stale library | Rescan required (user action); export still uses current visible set |

### 5.4 Integrity / “leaky filter” regressions

| Risk | Impact | Mitigation |
|------|--------|------------|
| Save bound to `library` by mistake | Wrong playlist | Type-level `VisibleResultSet`; single export function; T6 in CI |
| Race: filter changes during save | Partial wrong set | Snapshot `visibleResults` into local const at click time before IPC |
| Stale IPC reply from old scan | Wrong library | Generation IDs on scan responses |

### 5.5 Packaging / portability

| Risk | Impact | Mitigation |
|------|--------|------------|
| Installed-only build | Violates portable preference | electron-builder `portable` target as primary artifact |
| Settings written to unwritable locations | Persistence fails | Store under `%APPDATA%/vlc-playlist-builder` or beside portable exe with fallback |

---

## 6. Default Configuration (V1)

```ts
const DEFAULT_VIDEO_EXTENSIONS = [
  ".mp4", ".mkv", ".avi", ".mov", ".wmv", ".webm", ".m4v",
  ".mpg", ".mpeg", ".ts", ".m2ts", ".flv",
];
```

- Match full path: **off** by default (filename-primary).  
- Recurse: **on** by default per root (user can disable).  
- Export extension: user choice `.m3u` / `.m3u8` in save dialog.

### 6.1 UI aesthetic (dark mode)

V1 is **dark-only** (no light theme toggle).

| Token role | Direction |
|------------|-----------|
| App background | Near-black / charcoal (e.g. zinc-950) |
| Surfaces (inputs, list) | Slightly elevated zinc-900 |
| Primary text | High-contrast off-white |
| Secondary text / paths | Muted zinc-400 |
| Accent (Scan / Save) | Single restrained accent (e.g. teal or amber — pick one; avoid purple glow) |
| Borders | Low-contrast hairlines, not heavy cards |

Agent guidance also lives in `.cursor/rules/vlc-playlist-builder.mdc` (`alwaysApply: true`).

---

## 7. Definition of Done (V1)

1. Portable Windows `.exe` builds from CI or documented local script.  
2. All T1–T11 pass, including Hidden Filter and UTF-8.  
3. Stress test recorded (counts + rough timings) in `progress.md`.  
4. No in-scope requirement left without a Sprint work item (traceability above).  
5. Out-of-scope features remain absent.

---

## 8. Suggested next step

Approve this plan (and stack choice: **Electron + React + TypeScript**), then start **Sprint 1.1** scaffolding and the scanner module with unit tests for `filterLibrary` and skip/dedupe behavior.

---

## 9. V1.2 — Playlist Queue / Staging

V1 exported the live filter view. V1.2 introduces a **session-only playlist queue**: search → Add → search again → Add → Save exports the queue only.

**Canonical plan:** [`docs/PLAN-playlist-queue.md`](docs/PLAN-playlist-queue.md)

**Integrity:** Save MUST snapshot `playlistQueue` at click time — never `library` or un-added `visibleResults`.
