import { useEffect, useState } from 'react'

// RegionGate: only visitors from Vietnam see the store.
// Everyone else gets a full-screen "not available in your region" page
// instead of the storefront (2026-12-08, user request: block the site
// from the frontend for visitors outside Vietnam).
//
// How it works: on mount, in the browser only, it fetches Cloudflare's
// trace endpoint (https://www.cloudflare.com/cdn-cgi/trace), which
// returns the visitor's country as `loc=VN` etc. (CORS-enabled, no key).
// If the country is known and is not VN, the whole app is replaced by
// the "not available" page.
//
// Safety:
// - The check runs in useEffect, which never runs during the prerender /
//   SSR pass, so the static HTML stays the normal store (link previews
//   keep working, and the sitemap is unaffected).
// - Googlebot is exempt: it renders pages from non-Vietnam IPs, and
//   Search Console (2026-12-14) showed the homepage's latest crawl
//   rendered as this region page instead of the store content. A
//   Googlebot user-agent skips the gate and sees the normal store.
// - It FAILS OPEN: if the country cannot be determined (network error,
//   no `loc=` line, unexpected response), the store is shown. A
//   geolocation outage must never lock out Vietnamese visitors.
// - The API itself is already geo-blocked at Cloudflare (WAF custom
//   rule: only VN may call api.dienmayqmg.com); this gate is the
//   visible frontend half of the same block.
export default function RegionGate({ children }) {
  const [blocked, setBlocked] = useState(false)

  useEffect(() => {
    // Googlebot renders from non-VN IPs; exempt it so Google indexes the
    // store content, not the region page (Search Console, 2026-12-14).
    if (/googlebot/i.test(navigator.userAgent)) return undefined
    let cancelled = false
    fetch('https://www.cloudflare.com/cdn-cgi/trace', { mode: 'cors', cache: 'no-store' })
      .then((r) => (r.ok ? r.text() : ''))
      .then((text) => {
        if (cancelled) return
        const m = text.match(/^loc=([A-Z]{2})$/m)
        const country = m ? m[1] : ''
        // Block only when we positively know the visitor is outside VN.
        if (country && country !== 'VN') setBlocked(true)
      })
      .catch(() => {
        // Fail open on network error: show the store.
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (blocked) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center px-6">
        <div className="max-w-lg text-center">
          <h1 className="text-2xl font-bold text-gray-900">
            This website is not available in your region.
          </h1>
          <p className="mt-4 text-gray-600">
            Trang web này không khả dụng tại khu vực của bạn.
          </p>
          <p className="mt-3 text-sm text-gray-500">
            Quang Minh Group only serves customers in Vietnam.
          </p>
        </div>
      </div>
    )
  }
  return children
}
