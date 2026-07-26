import { describe, expect, it } from 'vitest'
import { filterLibrary } from './filter'
import type { MediaItem } from './types'

function item(partial: Pick<MediaItem, 'path' | 'filename'> & { rootId?: string }): MediaItem {
  return {
    path: partial.path,
    filename: partial.filename,
    filenameLower: partial.filename.toLocaleLowerCase(),
    pathLower: partial.path.toLocaleLowerCase(),
    rootId: partial.rootId ?? 'root-1'
  }
}

describe('filterLibrary', () => {
  const library = [
    item({ path: 'D:\\Videos\\Animals\\Cat.mp4', filename: 'Cat.mp4' }),
    item({ path: 'D:\\Videos\\Animals\\Dog.mp4', filename: 'Dog.mp4' }),
    item({ path: 'D:\\Videos\\Misc\\Catalog.mp4', filename: 'Catalog.mp4' }),
    item({ path: 'D:\\Videos\\Pets\\kitten.MP4', filename: 'kitten.MP4' })
  ]

  it('returns a copy of the full library when query is empty', () => {
    const result = filterLibrary(library, { query: '  ', matchFullPath: false })
    expect(result).toEqual(library)
    expect(result).not.toBe(library)
  })

  it('matches filenames case-insensitively', () => {
    const result = filterLibrary(library, { query: 'cat', matchFullPath: false })
    expect(result.map((r) => r.filename)).toEqual(['Cat.mp4', 'Catalog.mp4'])
  })

  it('does not match path segments when matchFullPath is false', () => {
    const result = filterLibrary(library, { query: 'Animals', matchFullPath: false })
    expect(result).toEqual([])
  })

  it('matches path segments when matchFullPath is true', () => {
    const result = filterLibrary(library, { query: 'Animals', matchFullPath: true })
    expect(result.map((r) => r.filename)).toEqual(['Cat.mp4', 'Dog.mp4'])
  })

  it('Hidden Filter: Cat query never includes Dog', () => {
    const visible = filterLibrary(library, { query: 'Cat', matchFullPath: false })
    expect(visible.some((v) => v.filename === 'Dog.mp4')).toBe(false)
    expect(visible.map((v) => v.path).sort()).toEqual(
      ['D:\\Videos\\Animals\\Cat.mp4', 'D:\\Videos\\Misc\\Catalog.mp4'].sort()
    )
  })
})
