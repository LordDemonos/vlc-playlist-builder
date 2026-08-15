import { useEffect, useMemo, useState, useRef } from 'react'
import { filterLibrary } from '../../shared/filter'
import {
  addToQueue,
  clearQueue,
  moveQueueItem,
  removeFromQueue
} from '../../shared/playlistQueue'
import type { DisplayMode, MediaItem, ScanProgress, ScanRoot } from '../../shared/types'
import { PlaylistQueueList } from './components/PlaylistQueueList'
import { ResultsList } from './components/ResultsList'

function createRootId(): string {
  return `root-${crypto.randomUUID()}`
}

const idleProgress: ScanProgress = {
  scannedFiles: 0,
  skipped: 0,
  uniqueKept: 0,
  phase: 'idle',
  generation: 0
}

export default function App(): React.JSX.Element {
  const [roots, setRoots] = useState<ScanRoot[]>([])
  const [rootsExpanded, setRootsExpanded] = useState(true)
  const [library, setLibrary] = useState<MediaItem[]>([])
  const [playlistQueue, setPlaylistQueue] = useState<MediaItem[]>([])
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(() => new Set())
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [matchFullPath, setMatchFullPath] = useState(false)
  const [displayMode, setDisplayMode] = useState<DisplayMode>('windowed')
  const [progress, setProgress] = useState<ScanProgress>(idleProgress)
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [clearConfirmPending, setClearConfirmPending] = useState(false)
  const setProgressRef = useRef(setProgress)
  setProgressRef.current = setProgress
  const searchInputRef = useRef<HTMLInputElement>(null)

  const isScanning = progress.phase === 'scanning'

  function restoreInputFocus(): void {
    // Avoid Electron/Windows focus loss after native dialogs.
    window.focus()
    searchInputRef.current?.focus()
  }

  useEffect(() => {
    void window.playlistMaker.getSettings().then((settings) => {
      setDisplayMode(settings.displayMode)
    })
  }, [])

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedQuery(query), 120)
    return () => window.clearTimeout(handle)
  }, [query])

  useEffect(() => {
    return window.playlistMaker.onScanProgress((next) => {
      setProgressRef.current(next)
    })
  }, [])

  async function handleDisplayModeChange(mode: DisplayMode): Promise<void> {
    setDisplayMode(mode)
    await window.playlistMaker.setDisplayMode(mode)
  }

  const visibleResults = useMemo(
    () => filterLibrary(library, { query: debouncedQuery, matchFullPath }),
    [library, debouncedQuery, matchFullPath]
  )

  const selectedVisible = useMemo(
    () => visibleResults.filter((item) => selectedPaths.has(item.path)),
    [visibleResults, selectedPaths]
  )

  function toggleSelectedPath(path: string): void {
    setSelectedPaths((prev) => {
      const next = new Set(prev)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }

  function reportAdd(added: number, skippedDuplicates: number): void {
    if (added === 0 && skippedDuplicates === 0) {
      setMessage({ tone: 'error', text: 'Nothing to add.' })
      return
    }
    setMessage({
      tone: 'ok',
      text: `Added ${added} (skipped ${skippedDuplicates} duplicates).`
    })
  }

  function handleAddVisible(): void {
    setMessage(null)
    const result = addToQueue(playlistQueue, visibleResults)
    setPlaylistQueue(result.queue)
    reportAdd(result.added, result.skippedDuplicates)
  }

  function handleAddSelected(): void {
    setMessage(null)
    const result = addToQueue(playlistQueue, selectedVisible)
    setPlaylistQueue(result.queue)
    reportAdd(result.added, result.skippedDuplicates)
  }

  async function handleAddFolder(): Promise<void> {
    setMessage(null)
    const folder = await window.playlistMaker.selectFolder()
    restoreInputFocus()
    if (!folder) return
    setRoots((prev) => {
      if (prev.some((r) => r.path.toLowerCase() === folder.toLowerCase())) return prev
      return [...prev, { id: createRootId(), path: folder, recursive: true }]
    })
    setRootsExpanded(true)
  }

  function removeRoot(id: string): void {
    setRoots((prev) => prev.filter((r) => r.id !== id))
  }

  function toggleRecursive(id: string): void {
    setRoots((prev) =>
      prev.map((r) => (r.id === id ? { ...r, recursive: !r.recursive } : r))
    )
  }

  async function handleScan(): Promise<void> {
    setMessage(null)
    if (roots.length === 0) {
      setMessage({ tone: 'error', text: 'Add at least one folder before scanning.' })
      return
    }

    setProgress((prev) => ({
      ...prev,
      phase: 'scanning',
      scannedFiles: 0,
      skipped: 0,
      uniqueKept: 0
    }))

    try {
      const result = await window.playlistMaker.startScan(roots)
      setLibrary(result.library)
      setSelectedPaths(new Set())
      setRootsExpanded(false)
      setProgress(result.progress)
      if (result.progress.phase === 'cancelled') {
        setMessage({ tone: 'error', text: 'Scan cancelled.' })
      }
    } catch (error) {
      const text = error instanceof Error ? error.message : 'Scan failed.'
      setProgress((prev) => ({ ...prev, phase: 'error', errorMessage: text }))
      setMessage({ tone: 'error', text })
    }
  }

  async function handleCancelScan(): Promise<void> {
    await window.playlistMaker.cancelScan()
  }

  function handleClearQueueClick(): void {
    if (playlistQueue.length === 0) return
    // In-app confirm — window.confirm steals keyboard focus on Electron/Windows.
    setClearConfirmPending(true)
    setMessage({
      tone: 'error',
      text: `Clear ${playlistQueue.length} queued item(s)? Click Confirm clear.`
    })
  }

  function handleConfirmClearQueue(): void {
    setPlaylistQueue(clearQueue())
    setClearConfirmPending(false)
    setMessage({ tone: 'ok', text: 'Queue cleared.' })
    restoreInputFocus()
  }

  function handleCancelClearQueue(): void {
    setClearConfirmPending(false)
    setMessage(null)
    restoreInputFocus()
  }

  async function handleSave(): Promise<void> {
    setMessage(null)
    setClearConfirmPending(false)

    // Integrity: snapshot the playlist queue at click time — never library or filter view.
    const snapshot = playlistQueue
    if (snapshot.length === 0) {
      setMessage({
        tone: 'error',
        text: 'Cannot save an empty playlist. Add items to the queue first.'
      })
      return
    }

    const destination = await window.playlistMaker.savePlaylistDialog('playlist.m3u8')
    restoreInputFocus()
    if (!destination) return

    setIsSaving(true)
    try {
      const result = await window.playlistMaker.savePlaylist({
        paths: snapshot.map((item) => item.path),
        filenames: snapshot.map((item) => item.filename),
        destination,
        displayMode
      })

      if (!result.ok) {
        setMessage({ tone: 'error', text: result.error })
        return
      }

      const optNote =
        displayMode === 'default'
          ? ''
          : ' Enable VLC: Preferences → Playlist → “Enable EXTVLCOPT options” if ignored.'
      setMessage({
        tone: 'ok',
        text: `Saved ${snapshot.length} item(s) to ${result.path}.${optNote}`
      })
    } finally {
      setIsSaving(false)
      restoreInputFocus()
    }
  }

  const showRootsBody = rootsExpanded || roots.length === 0

  return (
    <div className="app">
      <header className="brand">
        <div>
          <h1>VLC Playlist Builder</h1>
          <p>Scan folders, filter matches, add them to the queue, then save.</p>
        </div>
        {message ? <div className={`message ${message.tone}`}>{message.text}</div> : null}
      </header>

      <section className="panel roots">
        <div className="row roots-header">
          <button
            type="button"
            className="btn"
            onClick={() => setRootsExpanded((v) => !v)}
            aria-expanded={showRootsBody}
          >
            Folders ({roots.length}) {showRootsBody ? '▾' : '▸'}
          </button>
          <button type="button" className="btn" onClick={() => void handleAddFolder()}>
            Add folder
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleScan()}
            disabled={isScanning || roots.length === 0}
          >
            {isScanning ? 'Scanning…' : 'Scan'}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => void handleCancelScan()}
            disabled={!isScanning}
          >
            Cancel
          </button>
        </div>

        {showRootsBody ? (
          roots.length === 0 ? (
            <div className="empty">
              No folders yet. Add one or more video roots, then Scan once.
            </div>
          ) : (
            roots.map((root) => (
              <div className="root-item" key={root.id}>
                <code title={root.path}>{root.path}</code>
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={root.recursive}
                    onChange={() => toggleRecursive(root.id)}
                  />
                  Recursive
                </label>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => removeRoot(root.id)}
                >
                  Remove
                </button>
              </div>
            ))
          )
        ) : null}
      </section>

      <section className="panel results">
        <div className="row search-row">
          <input
            ref={searchInputRef}
            type="search"
            placeholder="Filter by filename…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Filter results"
          />
          <label className="checkbox">
            <input
              type="checkbox"
              checked={matchFullPath}
              onChange={(event) => setMatchFullPath(event.target.checked)}
            />
            Match full path
          </label>
          <label className="field">
            <span>VLC display</span>
            <select
              value={displayMode}
              onChange={(event) =>
                void handleDisplayModeChange(event.target.value as DisplayMode)
              }
              aria-label="VLC display mode for playlist items"
            >
              <option value="default">Default (VLC preference)</option>
              <option value="windowed">Windowed</option>
              <option value="fullscreen">Fullscreen</option>
            </select>
          </label>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleAddVisible}
            disabled={visibleResults.length === 0}
          >
            Add all visible
          </button>
          <button
            type="button"
            className="btn"
            onClick={handleAddSelected}
            disabled={selectedVisible.length === 0}
          >
            Add selected
          </button>
        </div>

        <div className="results-header">
          <span>
            Showing <strong>{visibleResults.length}</strong> of{' '}
            <strong>{library.length}</strong>
          </span>
          <span>
            Selected: <strong>{selectedVisible.length}</strong>
          </span>
        </div>

        <ResultsList
          items={visibleResults}
          selectedPaths={selectedPaths}
          onTogglePath={toggleSelectedPath}
        />
      </section>

      <section className="panel queue">
        <div className="row queue-header">
          <span>
            Queue: <strong>{playlistQueue.length}</strong>
          </span>
          {clearConfirmPending ? (
            <>
              <button type="button" className="btn btn-danger" onClick={handleConfirmClearQueue}>
                Confirm clear
              </button>
              <button type="button" className="btn" onClick={handleCancelClearQueue}>
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn"
              onClick={handleClearQueueClick}
              disabled={playlistQueue.length === 0}
            >
              Clear queue
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleSave()}
            disabled={isSaving || isScanning || playlistQueue.length === 0}
          >
            {isSaving ? 'Saving…' : 'Save playlist'}
          </button>
        </div>

        <PlaylistQueueList
          items={playlistQueue}
          onMoveUp={(path) => setPlaylistQueue((q) => moveQueueItem(q, path, 'up'))}
          onMoveDown={(path) => setPlaylistQueue((q) => moveQueueItem(q, path, 'down'))}
          onRemove={(path) => setPlaylistQueue((q) => removeFromQueue(q, path))}
        />
      </section>

      <footer className="panel status-bar">
        <span>
          Library: <strong>{library.length}</strong>
        </span>
        <span>
          Showing: <strong>{visibleResults.length}</strong>
        </span>
        <span>
          Queue: <strong>{playlistQueue.length}</strong>
        </span>
        <span>
          Scanned files: <strong>{progress.scannedFiles}</strong>
        </span>
        <span>
          Skipped: <strong>{progress.skipped}</strong>
        </span>
        <span>
          Status: <strong>{progress.phase}</strong>
        </span>
      </footer>
    </div>
  )
}
