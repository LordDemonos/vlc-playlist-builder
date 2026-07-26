import type { FilterOptions, MediaItem } from './types'

/**
 * Pure filter over the scanned library.
 * Empty query returns a shallow copy of the full library (still a distinct view).
 */
export function filterLibrary(
  library: readonly MediaItem[],
  { query, matchFullPath }: FilterOptions
): MediaItem[] {
  const q = query.trim().toLocaleLowerCase()
  if (!q) return library.slice()

  return library.filter((item) => {
    if (item.filenameLower.includes(q)) return true
    if (matchFullPath && item.pathLower.includes(q)) return true
    return false
  })
}
