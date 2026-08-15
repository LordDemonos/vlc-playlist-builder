import type { MediaItem, PlaylistQueue } from './types'

export type { PlaylistQueue }

export type AddToQueueResult = {
  queue: MediaItem[]
  added: number
  skippedDuplicates: number
}

/** Windows-first app: path identity is case-insensitive. */
function pathKey(path: string): string {
  return path.toLowerCase()
}

function buildKeySet(queue: readonly MediaItem[]): Set<string> {
  const keys = new Set<string>()
  for (const item of queue) {
    keys.add(pathKey(item.path))
  }
  return keys
}

/**
 * Append items to the queue, skipping paths already present (absolute-path identity).
 */
export function addToQueue(
  queue: readonly MediaItem[],
  items: readonly MediaItem[]
): AddToQueueResult {
  const next = queue.slice()
  const seen = buildKeySet(next)
  let added = 0
  let skippedDuplicates = 0

  for (const item of items) {
    const key = pathKey(item.path)
    if (seen.has(key)) {
      skippedDuplicates += 1
      continue
    }
    seen.add(key)
    next.push(item)
    added += 1
  }

  return { queue: next, added, skippedDuplicates }
}

export function removeFromQueue(queue: readonly MediaItem[], path: string): MediaItem[] {
  const key = pathKey(path)
  return queue.filter((item) => pathKey(item.path) !== key)
}

export function clearQueue(): MediaItem[] {
  return []
}

export function moveQueueItem(
  queue: readonly MediaItem[],
  path: string,
  direction: 'up' | 'down'
): MediaItem[] {
  const key = pathKey(path)
  const index = queue.findIndex((item) => pathKey(item.path) === key)
  if (index < 0) return queue.slice()

  const target = direction === 'up' ? index - 1 : index + 1
  if (target < 0 || target >= queue.length) return queue.slice()

  const next = queue.slice()
  const [item] = next.splice(index, 1)
  if (!item) return queue.slice()
  next.splice(target, 0, item)
  return next
}
