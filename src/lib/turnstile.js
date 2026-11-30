// Cloudflare Turnstile (bot check) for public forms.
// The site key is public (VITE_TURNSTILE_SITE_KEY). If it is not set, the
// widget is never rendered and forms submit without a token; the backend
// only enforces verification once TURNSTILE_SECRET_KEY is set on Cloud Run.

export const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || ''

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js'

let scriptPromise = null

export function loadTurnstileScript() {
  if (typeof window === 'undefined') return Promise.resolve(false)
  if (window.turnstile) return Promise.resolve(true)
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve) => {
      const s = document.createElement('script')
      s.src = SCRIPT_SRC
      s.async = true
      s.defer = true
      s.onload = () => resolve(true)
      s.onerror = () => resolve(false)
      document.head.appendChild(s)
    })
  }
  return scriptPromise
}
