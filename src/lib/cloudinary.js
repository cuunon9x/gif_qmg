// Cloudinary image optimization (12/2026).
//
// The ORIGINAL image stays stored unchanged in Cloudinary. This helper
// only rewrites the DELIVERY URL: Cloudinary applies the transformation
// on the fly when the image is first requested and caches the result on
// its CDN, so the stored original is never modified. The bandwidth
// saving is ongoing; the transformation itself costs a small number of
// credits one-time per unique image+size (cached after first generation),
// while the bandwidth saving (the dominant cost) recurs on every view.
//
// Transformation: f_auto (WebP/AVIF when the browser supports it),
// q_auto (automatic quality), w_<width> (resize to the display width).
// The delivered file extension is also rewritten to .webp for static
// raster images (.png/.jpg/.jpeg → .webp) so the URL itself reads as
// the optimized format instead of the original .png/.jpg. The stored
// original is untouched — this only changes the delivery URL. Only
// Cloudinary URLs (res.cloudinary.com) are transformed; any other
// URL (Unsplash, local asset, etc.) is returned unchanged.
//
// If the URL already contains a transformation segment — i.e. the
// segment right after /upload/ is something other than a version
// (v123...) — it is returned as-is so a transformation is never
// double-applied and its extension is never changed (a URL that
// already carries a transformation may have been created with an
// explicit format). URLs with no version segment are also returned
// as-is (none exist in this codebase; every Cloudinary URL has a
// version).

const CLOUDINARY_HOST = 'res.cloudinary.com'

// Width presets, matched to the display size:
// - thumb (200): small thumbnails — cart, search suggestions, compare
//   tray, brand logos, gallery thumbnails.
// - card (800): product cards, category photos, project photos, compare
//   images. The card image is ~300-400px wide on desktop, so 800
//   covers retina without wasting bandwidth.
// - detail (1200): product detail main image, lightbox, OG/SEO image,
//   large banners and posters.
// - banner (1600): full-width hero/banner images.
export const CLOUDINARY_WIDTHS = {
  thumb: 200,
  card: 800,
  detail: 1200,
  banner: 1600,
}

export function cloudinaryOptimized(url, width = 800) {
  if (!url || typeof url !== 'string') return url
  if (!url.includes(CLOUDINARY_HOST)) return url
  const marker = '/image/upload/'
  const idx = url.indexOf(marker)
  if (idx === -1) return url
  const after = url.slice(idx + marker.length)
  // A version segment (v123...) means no transformation is present yet.
  // Anything else right after /upload/ is treated as an existing
  // transformation — return as-is, never double-apply.
  if (!/^v\d+(\/|$)/.test(after)) return url
  const w = Number(width) > 0 ? Math.round(Number(width)) : 800
  const optimized = `${url.slice(0, idx + marker.length)}f_auto,q_auto,w_${w}/${after}`
  return toWebpExtension(optimized)
}

// Rewrite the file extension of a delivery URL to .webp for static
// raster images (.png/.jpg/.jpeg). .gif (possibly animated), .webp,
// .svg and extension-less URLs are left untouched. The query string
// or fragment, if any, is preserved.
function toWebpExtension(url) {
  const cut = url.search(/[?#]/)
  const path = cut === -1 ? url : url.slice(0, cut)
  const suffix = cut === -1 ? '' : url.slice(cut)
  return path.replace(/\.(png|jpe?g)$/i, '.webp') + suffix
}
