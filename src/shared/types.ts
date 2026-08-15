/** Immutable snapshot of one video file discovered by the scanner. */
export type MediaItem = {
  /** Absolute, normalized path — unique identity for dedupe + M3U line */
  path: string
  /** Basename including extension (e.g. "Vacation.mp4") */
  filename: string
  /** Precomputed lowercase filename for fast contains() */
  filenameLower: string
  /** Precomputed lowercase full path for optional path matching */
  pathLower: string
  /** Root that produced this entry */
  rootId: string
}

export type ScanRoot = {
  id: string
  path: string
  recursive: boolean
}

export type ScanPhase = 'idle' | 'scanning' | 'complete' | 'cancelled' | 'error'

export type ScanProgress = {
  scannedFiles: number
  skipped: number
  uniqueKept: number
  currentPath?: string
  phase: ScanPhase
  generation: number
  errorMessage?: string
}

export type FilterOptions = {
  query: string
  matchFullPath: boolean
}

/** How VLC should present each playlist item (via #EXTVLCOPT). */
export type DisplayMode = 'default' | 'windowed' | 'fullscreen'

export type AppSettings = {
  lastBrowseFolder: string | null
  lastSaveFolder: string | null
  videoExtensions: string[]
  /** Persisted VLC display mode for exported playlists */
  displayMode: DisplayMode
}

/** Live filter view only — not the export source (V1.1+). */
export type VisibleResultSet = readonly MediaItem[]

/** Ordered playlist staging queue — sole Save/export source (V1.1+). */
export type PlaylistQueue = readonly MediaItem[]

export type ScanCompletePayload = {
  generation: number
  library: MediaItem[]
  progress: ScanProgress
}

export type ExportRequest = {
  /** Absolute paths from the playlist queue snapshot only */
  paths: string[]
  filenames: string[]
  destination: string
  displayMode: DisplayMode
}

export type ExportResult =
  | { ok: true; path: string }
  | { ok: false; error: string }

export type FolderDialogKind = 'browse' | 'save'
