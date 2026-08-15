import { useVirtualizer } from '@tanstack/react-virtual'
import { useRef } from 'react'
import type { MediaItem } from '../../../shared/types'

type ResultsListProps = {
  items: readonly MediaItem[]
  selectedPaths: ReadonlySet<string>
  onTogglePath: (path: string) => void
}

export function ResultsList({
  items,
  selectedPaths,
  onTogglePath
}: ResultsListProps): React.JSX.Element {
  const parentRef = useRef<HTMLDivElement>(null)
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 40,
    overscan: 12
  })

  if (items.length === 0) {
    return (
      <div className="results-viewport">
        <div className="empty">No matching videos. Adjust your search or scan folders.</div>
      </div>
    )
  }

  return (
    <div className="results-viewport" ref={parentRef}>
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
          const selected = selectedPaths.has(item.path)
          return (
            <div
              key={item.path}
              className={`result-row${selected ? ' selected' : ''}`}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                transform: `translateY(${virtualRow.start}px)`
              }}
              onClick={() => onTogglePath(item.path)}
              role="option"
              aria-selected={selected}
            >
              <div className="name" title={item.filename}>
                {item.filename}
              </div>
              <div className="path" title={item.path}>
                {item.path}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
