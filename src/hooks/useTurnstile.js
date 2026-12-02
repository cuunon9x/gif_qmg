import { useEffect, useRef, useCallback } from 'react'
import { TURNSTILE_SITE_KEY, loadTurnstileScript } from '../lib/turnstile'

// Renders a managed Turnstile widget into the returned container div, but
// only when a site key is configured (VITE_TURNSTILE_SITE_KEY). The widget
// usually issues a token on its own shortly after the form mounts; the
// token is single-use and expires after 5 minutes.
//
// ensureToken() returns the stored token, or executes the widget and waits
// for a fresh one when the stored token is missing/expired. It resolves
// null when Turnstile is not configured or the check does not complete in
// time - the caller should then abort the submit with a friendly message.
export function useTurnstile() {
  const containerRef = useRef(null)
  const widgetRef = useRef(null)
  const tokenRef = useRef(null)
  const waiterRef = useRef(null)

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return undefined
    let cancelled = false
    loadTurnstileScript().then((ok) => {
      if (!ok || cancelled || !containerRef.current || !window.turnstile) return
      widgetRef.current = window.turnstile.render(containerRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        callback: (token) => {
          tokenRef.current = token
          if (waiterRef.current) {
            waiterRef.current(token)
            waiterRef.current = null
          }
        },
        'expired-callback': () => {
          tokenRef.current = null
        },
        'error-callback': () => {
          tokenRef.current = null
          if (waiterRef.current) {
            waiterRef.current(null)
            waiterRef.current = null
          }
        },
      })
    })
    return () => {
      cancelled = true
    }
  }, [])

  const ensureToken = useCallback(async () => {
    if (!TURNSTILE_SITE_KEY) return null
    if (tokenRef.current) return tokenRef.current
    if (!window.turnstile || widgetRef.current == null) return null
    return new Promise((resolve) => {
      waiterRef.current = resolve
      try {
        window.turnstile.execute(widgetRef.current)
      } catch {
        waiterRef.current = null
        resolve(null)
      }
      setTimeout(() => {
        if (waiterRef.current) {
          waiterRef.current = null
          resolve(tokenRef.current)
        }
      }, 8000)
    })
  }, [])

  // reset() clears the stored token and makes the widget issue a fresh one.
  // Tokens are single-use: after a submit consumes one, the next submit
  // must not reuse it or siteverify rejects it as a duplicate.
  const reset = useCallback(() => {
    tokenRef.current = null
    if (window.turnstile && widgetRef.current != null) {
      try {
        window.turnstile.reset(widgetRef.current)
      } catch {
        // Widget already gone; the next ensureToken() re-executes it.
      }
    }
  }, [])

  return { containerRef, ensureToken, enabled: Boolean(TURNSTILE_SITE_KEY), reset }
}
