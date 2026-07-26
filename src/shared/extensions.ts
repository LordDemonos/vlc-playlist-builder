export const DEFAULT_VIDEO_EXTENSIONS = [
  '.mp4',
  '.mkv',
  '.avi',
  '.mov',
  '.wmv',
  '.webm',
  '.m4v',
  '.mpg',
  '.mpeg',
  '.ts',
  '.m2ts',
  '.flv'
] as const

export function normalizeExtension(ext: string): string {
  const trimmed = ext.trim().toLowerCase()
  if (!trimmed) return ''
  return trimmed.startsWith('.') ? trimmed : `.${trimmed}`
}

export function buildExtensionSet(extensions: readonly string[]): Set<string> {
  const set = new Set<string>()
  for (const ext of extensions) {
    const normalized = normalizeExtension(ext)
    if (normalized) set.add(normalized)
  }
  return set
}
