import { readdir } from 'fs/promises'
import path from 'path'
import { buildExtensionSet } from '../shared/extensions'
import type { MediaItem, ScanProgress, ScanRoot } from '../shared/types'

const YIELD_EVERY = 64
const PROGRESS_MIN_MS = 50

export type ScanOptions = {
  roots: ScanRoot[]
  extensions: readonly string[]
  signal?: AbortSignal
  generation: number
  onProgress?: (progress: ScanProgress) => void
}

export type ScanResult = {
  library: MediaItem[]
  progress: ScanProgress
}

function yieldEventLoop(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve))
}

function toLongPath(absolutePath: string): string {
  if (process.platform !== 'win32') return absolutePath
  if (absolutePath.startsWith('\\\\?\\') || absolutePath.startsWith('\\\\')) {
    return absolutePath
  }
  return `\\\\?\\${absolutePath}`
}

function fromLongPath(absolutePath: string): string {
  if (process.platform !== 'win32') return absolutePath
  return absolutePath.startsWith('\\\\?\\') ? absolutePath.slice(4) : absolutePath
}

function normalizeIdentityPath(absolutePath: string): string {
  const resolved = path.resolve(absolutePath)
  return process.platform === 'win32' ? resolved.normalize('NFC') : resolved
}

type StackEntry = {
  dirPath: string
  recursive: boolean
  rootId: string
}

export async function scanRoots(options: ScanOptions): Promise<ScanResult> {
  const { roots, extensions, signal, generation, onProgress } = options
  const extensionSet = buildExtensionSet(extensions)
  const seen = new Set<string>()
  const library: MediaItem[] = []

  let scannedFiles = 0
  let skipped = 0
  let lastProgressAt = 0

  const emit = (phase: ScanProgress['phase'], currentPath?: string, errorMessage?: string): void => {
    const progress: ScanProgress = {
      scannedFiles,
      skipped,
      uniqueKept: library.length,
      currentPath,
      phase,
      generation,
      errorMessage
    }
    onProgress?.(progress)
  }

  const maybeEmitProgress = (currentPath?: string): void => {
    const now = Date.now()
    if (now - lastProgressAt >= PROGRESS_MIN_MS) {
      lastProgressAt = now
      emit('scanning', currentPath)
    }
  }

  emit('scanning')

  const stack: StackEntry[] = []
  const seenRoots = new Set<string>()

  for (const root of roots) {
    if (signal?.aborted) {
      const progress: ScanProgress = {
        scannedFiles,
        skipped,
        uniqueKept: library.length,
        phase: 'cancelled',
        generation
      }
      return { library, progress }
    }

    const absoluteRoot = normalizeIdentityPath(root.path)
    const rootKey = absoluteRoot.toLowerCase()
    if (seenRoots.has(rootKey)) continue
    seenRoots.add(rootKey)
    stack.push({ dirPath: absoluteRoot, recursive: root.recursive, rootId: root.id })
  }

  let ops = 0

  while (stack.length > 0) {
    if (signal?.aborted) {
      const progress: ScanProgress = {
        scannedFiles,
        skipped,
        uniqueKept: library.length,
        phase: 'cancelled',
        generation
      }
      onProgress?.(progress)
      return { library, progress }
    }

    const current = stack.pop()
    if (!current) break

    let entries
    try {
      entries = await readdir(toLongPath(current.dirPath), { withFileTypes: true })
    } catch {
      skipped += 1
      maybeEmitProgress(current.dirPath)
      continue
    }

    for (const entry of entries) {
      if (signal?.aborted) break

      ops += 1
      if (ops % YIELD_EVERY === 0) {
        await yieldEventLoop()
      }

      const entryPath = normalizeIdentityPath(path.join(current.dirPath, entry.name))

      let isDirectory = false
      let isFile = false
      try {
        isDirectory = entry.isDirectory()
        isFile = entry.isFile()
      } catch {
        skipped += 1
        continue
      }

      // Handle unknown types (symlinks) carefully via dirent when possible
      if (!isDirectory && !isFile) {
        try {
          // Some platforms report symlinks as neither; skip rather than follow for V1
          skipped += 1
        } catch {
          skipped += 1
        }
        continue
      }

      if (isDirectory) {
        if (current.recursive) {
          stack.push({
            dirPath: entryPath,
            recursive: true,
            rootId: current.rootId
          })
        }
        continue
      }

      scannedFiles += 1
      const ext = path.extname(entry.name).toLowerCase()
      if (!extensionSet.has(ext)) {
        maybeEmitProgress(entryPath)
        continue
      }

      const identity = process.platform === 'win32' ? entryPath.toLowerCase() : entryPath
      if (seen.has(identity)) {
        maybeEmitProgress(entryPath)
        continue
      }
      seen.add(identity)

      const filename = entry.name
      library.push({
        path: fromLongPath(entryPath),
        filename,
        filenameLower: filename.toLocaleLowerCase(),
        pathLower: fromLongPath(entryPath).toLocaleLowerCase(),
        rootId: current.rootId
      })
      maybeEmitProgress(entryPath)
    }
  }

  if (signal?.aborted) {
    const progress: ScanProgress = {
      scannedFiles,
      skipped,
      uniqueKept: library.length,
      phase: 'cancelled',
      generation
    }
    onProgress?.(progress)
    return { library, progress }
  }

  const progress: ScanProgress = {
    scannedFiles,
    skipped,
    uniqueKept: library.length,
    phase: 'complete',
    generation
  }
  onProgress?.(progress)
  return { library, progress }
}
