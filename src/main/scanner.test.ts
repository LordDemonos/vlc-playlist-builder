import { mkdir, mkdtemp, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import path from 'path'
import { describe, expect, it } from 'vitest'
import { scanRoots } from './scanner'

async function makeTree(): Promise<{ root: string; locked?: string }> {
  const root = await mkdtemp(path.join(tmpdir(), 'vlc-scan-'))
  await mkdir(path.join(root, 'sub'), { recursive: true })
  await writeFile(path.join(root, 'Cat.mp4'), 'x')
  await writeFile(path.join(root, 'notes.txt'), 'x')
  await writeFile(path.join(root, 'sub', 'Dog.mkv'), 'x')
  await writeFile(path.join(root, 'sub', 'Dup.mp4'), 'x')
  return { root }
}

describe('scanRoots', () => {
  it('keeps video extensions, skips others, and recurses', async () => {
    const { root } = await makeTree()
    const result = await scanRoots({
      roots: [{ id: 'r1', path: root, recursive: true }],
      extensions: ['.mp4', '.mkv'],
      generation: 1
    })

    expect(result.progress.phase).toBe('complete')
    expect(result.library.map((i) => i.filename).sort()).toEqual(['Cat.mp4', 'Dog.mkv', 'Dup.mp4'])
  })

  it('dedupes the same absolute path across overlapping roots', async () => {
    const { root } = await makeTree()
    const result = await scanRoots({
      roots: [
        { id: 'r1', path: root, recursive: true },
        { id: 'r2', path: root, recursive: true }
      ],
      extensions: ['.mp4', '.mkv'],
      generation: 2
    })

    const paths = result.library.map((i) => i.path)
    expect(new Set(paths).size).toBe(paths.length)
    expect(result.library).toHaveLength(3)
  })

  it('respects non-recursive roots', async () => {
    const { root } = await makeTree()
    const result = await scanRoots({
      roots: [{ id: 'r1', path: root, recursive: false }],
      extensions: ['.mp4', '.mkv'],
      generation: 3
    })

    expect(result.library.map((i) => i.filename)).toEqual(['Cat.mp4'])
  })
})
