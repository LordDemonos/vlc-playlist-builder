import { useEffect, useMemo, useState, useRef } from 'react'
import { filterLibrary } from '../../shared/filter'
import type { DisplayMode, MediaItem, ScanProgress, ScanRoot } from '../../shared/types'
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
  const [library, setLibrary] = useState<MediaItem[]>([])
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [matchFullPath, setMatchFullPath] = useState(false)
  const [displayMode, setDisplayMode] = useState<DisplayMode>('windowed')
  const [progress, setProgress] = useState<ScanProgress>(idleProgress)
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const setProgressRef = useRef(setProgress)
  setProgressRef.current = setProgress

  const isScanning = progress.phase === 'scanning'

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

  async function handleAddFolder(): Promise<void> {
    setMessage(null)
    const folder = await window.playlistMaker.selectFolder()
    if (!folder) return
    setRoots((prev) => {
      if (prev.some((r) => r.path.toLowerCase() === folder.toLowerCase())) return prev
      return [...prev, { id: createRootId(), path: folder, recursive: true }]
    })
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

  async function handleSave(): Promise<void> {
    setMessage(null)

    // Integrity: snapshot the visible filtered set at click time — never the full library.
    const snapshot = visibleResults
    if (snapshot.length === 0) {
      setMessage({
        tone: 'error',
        text: 'Cannot save an empty playlist. Refine your search or scan a folder first.'
      })
      return
    }

    const destination = await window.playlistMaker.savePlaylistDialog('playlist.m3u8')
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
    }
  }

  return (
    <div className="app">
      <header className="brand">
        <div>
          <h1>VLC Playlist Builder</h1>
          <p>Scan folders, filter live, export only what you see.</p>
        </div>
        {message ? <div className={`message ${message.tone}`}>{message.text}</div> : null}
      </header>

      <section className="panel roots">
        <div className="row">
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

        {roots.length === 0 ? (
          <div className="empty">No folders yet. Add one or more video roots.</div>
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
              <button type="button" className="btn btn-danger" onClick={() => removeRoot(root.id)}>
                Remove
              </button>
            </div>
          ))
        )}
      </section>

      <section className="panel results">
        <div className="row search-row">
          <input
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
            onClick={() => void handleSave()}
            disabled={isSaving || isScanning}
          >
            {isSaving ? 'Saving…' : 'Save playlist'}
          </button>
        </div>

        <div className="results-header">
          <span>
            Showing <strong>{visibleResults.length}</strong> of{' '}
            <strong>{library.length}</strong>
          </span>
        </div>

        <ResultsList items={visibleResults} />
      </section>

      <footer className="panel status-bar">
        <span>
          Library: <strong>{library.length}</strong>
        </span>
        <span>
          Showing: <strong>{visibleResults.length}</strong>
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
