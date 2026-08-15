import { writeFile } from 'fs/promises'
import type { DisplayMode, ExportRequest, ExportResult } from '../shared/types'

function extVlcOptForDisplayMode(mode: DisplayMode): string | null {
  switch (mode) {
    case 'default':
      return null
    case 'windowed':
      return '#EXTVLCOPT:no-fullscreen'
    case 'fullscreen':
      return '#EXTVLCOPT:fullscreen'
    default: {
      const _exhaustive: never = mode
      return _exhaustive
    }
  }
}

/**
 * Writes a UTF-8 M3U playlist from an explicit path list.
 * Callers MUST pass only a snapshot of the playlist queue (never the full library / un-added filter view).
 */
export async function writeM3uPlaylist(request: ExportRequest): Promise<ExportResult> {
  const { paths, filenames, destination, displayMode = 'default' } = request

  if (paths.length === 0) {
    return { ok: false, error: 'Cannot save an empty playlist. Add items to the queue first.' }
  }

  if (paths.length !== filenames.length) {
    return { ok: false, error: 'Export payload is invalid (paths/filenames length mismatch).' }
  }

  const displayOpt = extVlcOptForDisplayMode(displayMode)
  const lines: string[] = ['#EXTM3U']

  for (let i = 0; i < paths.length; i += 1) {
    const filePath = paths[i]
    const filename = filenames[i]
    if (!filePath) continue
    lines.push(`#EXTINF:-1,${filename ?? filePath}`)
    if (displayOpt) {
      lines.push(displayOpt)
    }
    lines.push(filePath)
  }
  lines.push('')

  try {
    await writeFile(destination, lines.join('\n'), { encoding: 'utf8' })
    return { ok: true, path: destination }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown write error'
    return { ok: false, error: `Failed to write playlist: ${message}` }
  }
}
