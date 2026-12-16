// src/hooks/useLoadMore.ts
// Client-side "show N at a time": loads the next batch when the sentinel scrolls
// into view, and exposes `more()` for a "Load more" button.
import { useCallback, useEffect, useRef, useState } from 'react'

export function useLoadMore(total: number, perPage = 20) {
  const [visible, setVisible] = useState(perPage)
  const sentinel = useRef<HTMLDivElement>(null)
  const hasMore = visible < total

  const more = useCallback(() => setVisible((v) => v + perPage), [perPage])
  const reset = useCallback(() => setVisible(perPage), [perPage])

  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasMore) return
    const io = new IntersectionObserver(
      (entries) => entries[0].isIntersecting && more(),
      { rootMargin: '200px' }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [hasMore, visible, more])

  return { visible, hasMore, more, reset, sentinel, remaining: Math.max(0, total - visible) }
}
