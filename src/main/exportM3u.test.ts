import { mkdtemp, readFile, rm } from 'fs/promises'
import { tmpdir } from 'os'
import path from 'path'
import { describe, expect, it } from 'vitest'
import { writeM3uPlaylist } from './exportM3u'

describe('writeM3uPlaylist', () => {
  it('rejects empty visible sets without writing', async () => {
    const result = await writeM3uPlaylist({
      paths: [],
      filenames: [],
      destination: 'C:\\temp\\should-not-exist.m3u8',
      displayMode: 'default'
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toMatch(/empty playlist|queue first/i)
    }
  })

  it('writes no EXTVLCOPT for default display mode', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'vlc-m3u-'))
    const destination = path.join(dir, 'out.m3u8')
    try {
      const result = await writeM3uPlaylist({
        paths: ['D:\\Videos\\Cat.mp4'],
        filenames: ['Cat.mp4'],
        destination,
        displayMode: 'default'
      })
      expect(result.ok).toBe(true)
      const body = await readFile(destination, 'utf8')
      expect(body).not.toMatch(/EXTVLCOPT/)
      expect(body).toContain('D:\\Videos\\Cat.mp4')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('writes no-fullscreen EXTVLCOPT for windowed mode', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'vlc-m3u-'))
    const destination = path.join(dir, 'out.m3u8')
    try {
      const result = await writeM3uPlaylist({
        paths: ['D:\\Videos\\Cat.mp4', 'D:\\Videos\\Dog.mp4'],
        filenames: ['Cat.mp4', 'Dog.mp4'],
        destination,
        displayMode: 'windowed'
      })
      expect(result.ok).toBe(true)
      const body = await readFile(destination, 'utf8')
      expect(body).toContain('#EXTVLCOPT:no-fullscreen')
      expect((body.match(/#EXTVLCOPT:no-fullscreen/g) ?? []).length).toBe(2)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('writes fullscreen EXTVLCOPT for fullscreen mode', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'vlc-m3u-'))
    const destination = path.join(dir, 'out.m3u8')
    try {
      const result = await writeM3uPlaylist({
        paths: ['D:\\Videos\\Cat.mp4'],
        filenames: ['Cat.mp4'],
        destination,
        displayMode: 'fullscreen'
      })
      expect(result.ok).toBe(true)
      const body = await readFile(destination, 'utf8')
      expect(body).toContain('#EXTVLCOPT:fullscreen')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
