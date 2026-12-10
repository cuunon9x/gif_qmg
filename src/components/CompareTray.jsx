import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { COMPARE_MIN, compareUrl, useCompare } from '../context/CompareContext'
import { fetchProductsBySlugs } from '../lib/productApi'
import UiIcon from './UiIcon'
import { cloudinaryOptimized } from '../lib/cloudinary'

// Fixed bottom compare tray (FPT Shop style): after the first product
// is added, a dark bar appears with a mini card per product
// (thumbnail + name), "Xóa tất cả" and a blue "So sánh ngay" button
// (QMG primary — FPT's red is not used, user decision 2026-12-02).
// The bar collapses to a "So sánh (n)" pill. "So sánh ngay" is
// disabled until at least 2 products are selected.
// Mobile restyle (user decision 2026-12-02): the tray floats as a
// rounded card (bottom-3, inset-x-3, rounded-2xl) instead of a
// full-width square bar; "Xóa tất cả" and "So sánh ngay" are two
// distinct pill buttons — white bg + blue text vs blue bg + white
// text; the product mini card is rounded-xl too.
export default function CompareTray() {
  const { items, remove, clear, notice } = useCompare()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(false)

  // Lazy catalog (12/2026): the tray's products (at most 3) are fetched
  // individually by slug instead of downloading the whole catalog.
  const [bySlug, setBySlug] = useState(new Map())
  useEffect(() => {
    const slugs = items.map((it) => it.slug).filter(Boolean)
    if (!slugs.length) { setBySlug(new Map()); return undefined }
    const ctrl = new AbortController()
    let cancelled = false
    fetchProductsBySlugs(slugs, ctrl.signal)
      .then((map) => { if (!cancelled) setBySlug(map) })
      .catch(() => {})
    return () => { cancelled = true; ctrl.abort() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.map((it) => it.slug).join(',')])
  const shown = items.filter((it) => bySlug.has(it.slug))

  // No tray on the compare page itself — the page IS the comparison
  // (on mobile the bar would eat a big chunk of the table).
  // NOTE: GitHub Pages redirects /so-sanh to /so-sanh/ (trailing
  // slash), so the pathname here is usually "/so-sanh/" — a strict
  // === '/so-sanh' check silently fails and the tray stays visible.
  const onComparePage = pathname === '/so-sanh' || pathname === '/so-sanh/'
  if (onComparePage) return null

  if (!shown.length && !notice) return null

  const goCompare = () => {
    if (shown.length < COMPARE_MIN) return
    navigate(compareUrl(shown))
  }

  return (
    <>
      {/* Toast (max 3 / different category) */}
      {notice && (
        <div className="fixed left-1/2 -translate-x-1/2 bottom-24 z-[70] bg-gray-900 text-white text-sm font-medium px-4 py-2.5 rounded-full shadow-lg max-w-[92vw] text-center">
          {notice.text}
        </div>
      )}
      {shown.length > 0 && (
        collapsed ? (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="fixed bottom-4 right-4 z-[60] bg-gray-900 text-white text-sm font-bold px-4 py-2.5 rounded-full shadow-lg hover:bg-gray-800"
          >
            <UiIcon name="scale" className="mr-1.5 h-4 w-4" />So sánh ({shown.length})
          </button>
        ) : (
          <div className="fixed bottom-0 inset-x-0 z-[60] bg-gray-900/95 backdrop-blur text-white shadow-[0_-4px_16px_rgba(0,0,0,0.25)] max-sm:bottom-3 max-sm:inset-x-3 max-sm:rounded-2xl max-sm:shadow-lg">
            <div className="max-w-6xl mx-auto px-3 py-2.5 flex items-center gap-2 sm:gap-3">
              <span className="hidden sm:block text-sm font-bold whitespace-nowrap"><UiIcon name="scale" className="mr-1.5 h-4 w-4" />So sánh</span>
              <div className="flex-1 flex items-center gap-2 overflow-x-auto min-w-0">
                {shown.map((it) => {
                  const p = bySlug.get(it.slug)
                  const variant = (p?.variants || []).find((v) => v?.id === it.variantId)
                  return (
                    <div key={it.slug} className="flex items-center gap-2 bg-white/10 rounded-xl pl-1.5 pr-1 py-1 shrink-0 max-w-[220px]">
                      <img src={cloudinaryOptimized(p?.image, 200)} alt="" className="w-9 h-9 rounded object-cover bg-white shrink-0" loading="lazy" />
                      <span className="text-xs leading-tight line-clamp-2 min-w-0">
                        {p?.name}
                        {variant?.label ? ` (${variant.label})` : ''}
                      </span>
                      <button
                        type="button"
                        aria-label={`Xóa ${p?.name}`}
                        onClick={() => remove(it.slug)}
                        className="text-white/70 hover:text-white font-bold px-1 shrink-0"
                      >
                        ✕
                      </button>
                    </div>
                  )
                })}
                {shown.length < 3 && (
                  <Link to="/may-lanh" className="shrink-0 text-xs text-white/80 border border-dashed border-white/40 rounded-lg px-3 py-2.5 hover:text-white hover:border-white">
                    + Thêm sản phẩm
                  </Link>
                )}
              </div>
              <button
                type="button"
                onClick={clear}
                className="shrink-0 text-xs sm:text-sm font-bold px-3 sm:px-4 py-2.5 rounded-full bg-white text-primary hover:bg-gray-100 transition-colors whitespace-nowrap"
              >
                Xóa tất cả
              </button>
              <button
                type="button"
                onClick={goCompare}
                disabled={shown.length < COMPARE_MIN}
                className={`shrink-0 text-xs sm:text-sm font-bold px-3 sm:px-5 py-2.5 rounded-full transition-colors ${
                  shown.length >= COMPARE_MIN
                    ? 'bg-primary text-white hover:bg-primary-dark'
                    : 'bg-white/20 text-white/60 cursor-not-allowed'
                }`}
                title={shown.length < COMPARE_MIN ? 'Chọn thêm sản phẩm để so sánh (tối thiểu 2)' : 'Mở bảng so sánh'}
              >
                So sánh ngay
              </button>
              <button
                type="button"
                aria-label="Thu gọn khay so sánh"
                onClick={() => setCollapsed(true)}
                className="shrink-0 text-white/70 hover:text-white px-1"
              >
                ⌄
              </button>
            </div>
          </div>
        )
      )}
    </>
  )
}
