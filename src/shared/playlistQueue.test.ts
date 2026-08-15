import { describe, expect, it } from 'vitest'
import { filterLibrary } from './filter'
import {
  addToQueue,
  clearQueue,
  moveQueueItem,
  removeFromQueue
} from './playlistQueue'
import type { MediaItem } from './types'

function item(path: string, filename?: string): MediaItem {
  const name = filename ?? path.split(/[/\\]/).pop() ?? path
  return {
    path,
    filename: name,
    filenameLower: name.toLocaleLowerCase(),
    pathLower: path.toLocaleLowerCase(),
    rootId: 'r1'
  }
}

describe('playlistQueue', () => {
  const cat = item('D:\\Videos\\Cat.mp4')
  const dog = item('D:\\Videos\\Dog.mp4')
  const bird = item('D:\\Videos\\Bird.mp4')

  it('adds new items and reports counts', () => {
    const result = addToQueue([], [cat, dog])
    expect(result.added).toBe(2)
    expect(result.skippedDuplicates).toBe(0)
    expect(result.queue).toEqual([cat, dog])
  })

  it('dedupes by absolute path (case-insensitive on win32)', () => {
    const first = addToQueue([], [cat])
    const second = addToQueue(first.queue, [item('D:\\videos\\cat.mp4', 'Cat.mp4'), dog])
    expect(second.added).toBe(1)
    expect(second.skippedDuplicates).toBe(1)
    expect(second.queue).toHaveLength(2)
    expect(second.queue[0]?.path).toBe(cat.path)
  })

  it('removes by path identity', () => {
    const queued = addToQueue([], [cat, dog]).queue
    const next = removeFromQueue(queued, 'D:\\videos\\DOG.mp4')
    expect(next.map((i) => i.filename)).toEqual(['Cat.mp4'])
  })

  it('clearQueue returns empty array', () => {
    expect(clearQueue()).toEqual([])
  })

  it('moves items up and down; clamps at ends', () => {
    const queued = [cat, dog, bird]
    expect(moveQueueItem(queued, dog.path, 'up').map((i) => i.filename)).toEqual([
      'Dog.mp4',
      'Cat.mp4',
      'Bird.mp4'
    ])
    expect(moveQueueItem(queued, dog.path, 'down').map((i) => i.filename)).toEqual([
      'Cat.mp4',
      'Bird.mp4',
      'Dog.mp4'
    ])
    expect(moveQueueItem(queued, cat.path, 'up')).toEqual(queued)
    expect(moveQueueItem(queued, bird.path, 'down')).toEqual(queued)
  })

  it('Hidden Queue: export paths equal only explicitly added items', () => {
    const library = [cat, dog, bird]
    const cats = filterLibrary(library, { query: 'cat', matchFullPath: false })
    const dogs = filterLibrary(library, { query: 'dog', matchFullPath: false })

    let queue = addToQueue([], cats).queue
    // Intentionally do not add dogs
    expect(dogs.length).toBeGreaterThan(0)

    const exportPaths = queue.map((i) => i.path)
    expect(exportPaths).toEqual([cat.path])
    expect(exportPaths).not.toContain(dog.path)
    expect(exportPaths).not.toContain(bird.path)

    queue = addToQueue(queue, dogs).queue
    expect(queue.map((i) => i.path).sort()).toEqual([cat.path, dog.path].sort())
  })
})
