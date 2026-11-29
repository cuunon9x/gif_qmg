import { useState, useRef, useCallback } from 'react'

/**
 * useInView – re-triggers animation every time element scrolls in/out of view.
 * Lesson from truonglai: do NOT call observer.disconnect() so it re-triggers.
 *
 * Callback ref: attaches the observer whenever the element mounts, even if it
 * renders later than the component mount (e.g. ProductDetailPage shows a
 * loading screen first, so ref.current is null on the first effect run).
 */
export default function useInView(threshold = 0.15) {
  const [inView, setInView] = useState(false)
  const observerRef = useRef(null)

  const ref = useCallback((el) => {
    if (observerRef.current) observerRef.current.disconnect()
    observerRef.current = null
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold }
    )
    observer.observe(el)
    observerRef.current = observer
  }, [threshold])

  return [ref, inView]

}
