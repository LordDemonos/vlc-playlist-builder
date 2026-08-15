import { useVirtualizer } from '@tanstack/react-virtual'
import { useRef } from 'react'
import type { MediaItem } from '../../../shared/types'

type PlaylistQueueListProps = {
  items: readonly MediaItem[]
  onMoveUp: (path: string) => void
  onMoveDown: (path: string) => void
  onRemove: (path: string) => void
}

export function PlaylistQueueList({
  items,
  onMoveUp,
  onMoveDown,
  onRemove
}: PlaylistQueueListProps): React.JSX.Element {
  const parentRef = useRef<HTMLDivElement>(null)
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 44,
    overscan: 12
  })

  if (items.length === 0) {
    return (
      <div className="results-viewport queue-viewport">
        <div className="empty">Queue is empty. Search, then Add.</div>
      </div>
    )
  }

  return (
    <div className="results-viewport queue-viewport" ref={parentRef}>
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: '100%',
          position: 'relative'
        }}
      >
        {virtualizer.getVirtualItems().map((virtualRow) => {
          const item = items[virtualRow.index]
          if (!item) return null
          const isFirst = virtualRow.index === 0
          const isLast = virtualRow.index === items.length - 1
          return (
            <div
              key={item.path}
              className="result-row queue-row"
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                transform: `translateY(${virtualRow.start}px)`
              }}
            >
              <div className="name" title={item.filename}>
                {item.filename}
              </div>
              <div className="path" title={item.path}>
                {item.path}
              </div>
              <div className="queue-actions">
                <button
                  type="button"
                  className="btn btn-tiny"
                  disabled={isFirst}
                  onClick={() => onMoveUp(item.path)}
                  aria-label={`Move ${item.filename} up`}
                >
                  Up
                </button>
                <button
                  type="button"
                  className="btn btn-tiny"
                  disabled={isLast}
                  onClick={() => onMoveDown(item.path)}
                  aria-label={`Move ${item.filename} down`}
                >
                  Down
                </button>
                <button
                  type="button"
                  className="btn btn-tiny btn-danger"
                  onClick={() => onRemove(item.path)}
                  aria-label={`Remove ${item.filename}`}
                >
                  Remove
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
