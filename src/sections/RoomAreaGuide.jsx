import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import useInView from '../hooks/useInView'
import { useCatalog } from '../context/CatalogContext'
import { hpOptions } from '../lib/categoryFilters'
import { fetchProductPage } from '../lib/productApi'
import { cloudinaryOptimized } from '../lib/cloudinary'

// Room-size → capacity mapping, same as the buying guide on /may-lanh:
// under 15m² → 1HP, 15–20m² → 1.5HP, 20–30m² → 2HP, over 30m² → 2.5HP+.
// Each card links to /may-lanh pre-filtered by HP (?hp=...). The HP of a
// card is checked against the live catalog: when the target HP has no
// products, the card links to the closest HP that does. Verified 12/2026:
// HP 1, 1.5, 2 and 2.5 all have products, so all four cards link as shown.
const GUIDE = [
  { room: 'Phòng dưới 15m²', hp: '1', hpLabel: '1HP' },
  { room: 'Phòng 15–20m²', hp: '1.5', hpLabel: '1.5HP' },
  { room: 'Phòng 20–30m²', hp: '2', hpLabel: '2HP' },
  { room: 'Phòng trên 30m²', hp: '2.5', hpLabel: '2.5HP trở lên' },
]

function closestHp(target, available) {
  if (available.includes(target)) return target
  if (!available.length) return target
  const t = parseFloat(target)
  return available.reduce((best, cur) =>
    (Math.abs(parseFloat(cur) - t) < Math.abs(parseFloat(best) - t) ? cur : best),
  )
}

export default function RoomAreaGuide() {
  const [headRef, headIn] = useInView()
  const [gridRef, gridIn] = useInView()
  const { products, subcategories } = useCatalog()

  // HP values actually present on may-lanh products (brand slugs are the
  // subcategories whose parentSlug is 'may-lanh'). First paint uses the
  // prerendered products; a background fetch reads the authoritative HP
  // list from the server facets, so the links stay correct without
  // downloading the whole catalog.
  const [availableHps, setAvailableHps] = useState(() => {
    const brandSlugs = new Set(
      (subcategories || []).filter((s) => s.parentSlug === 'may-lanh').map((s) => s.slug),
    )
    if (!brandSlugs.size) return []
    const mayLanhProducts = (products || []).filter((p) => brandSlugs.has(p.category))
    return hpOptions(mayLanhProducts).map((h) => h.id)
  })
  useEffect(() => {
    const ctrl = new AbortController()
    fetchProductPage({ category: 'may-lanh', limit: 1 }, ctrl.signal)
      .then((data) => {
        const hps = (data.facets?.hp || []).map((h) => h.id).filter(Boolean)
        if (hps.length) setAvailableHps(hps)
      })
      .catch(() => {})
    return () => ctrl.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <section className="relative py-10 overflow-hidden">
      {/* Blurred banner photo as backdrop: the strong blur dissolves the
          banner's own headline text into soft colour washes so it no
          longer competes with this section's heading and cards.
          scale-110 hides the transparent edge the blur filter creates. */}
      <img
        src={cloudinaryOptimized('https://res.cloudinary.com/dflar7nvn/image/upload/v1785741825/qmg/products/ootquimzm1ch1owjcekx.png', 1200)}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover blur-xl scale-110" loading="lazy"
      />
      <div className="absolute inset-0 bg-white/60" aria-hidden="true" />
      <div className="relative max-w-7xl mx-auto px-4">
        <div ref={headRef} className={`text-center mb-8 fade-up ${headIn ? 'in-view' : ''}`}>
          <span className="text-primary font-semibold text-xs uppercase tracking-widest">Chọn theo diện tích</span>
          <h2 className="text-2xl md:text-3xl font-bold mt-1 text-gray-800">Chọn máy lạnh theo diện tích phòng</h2>
          <p className="text-gray-500 text-sm mt-2 max-w-lg mx-auto">
            Chọn đúng công suất giúp máy làm lạnh nhanh, chạy êm và tiết kiệm điện hơn.
          </p>
        </div>

        <div ref={gridRef} className={`grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 fade-up ${gridIn ? 'in-view' : ''}`}>
          {GUIDE.map((g, i) => {
            const hp = closestHp(g.hp, availableHps)
            return (
              <Link
                key={g.hp}
                to={`/may-lanh?hp=${hp}`}
                className="group rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 text-center hover:border-primary hover:shadow-md transition-all"
                style={{ transitionDelay: `${i * 60}ms` }}
              >
                <div className="text-sm sm:text-base font-bold text-gray-800">{g.room}</div>
                <div className="mt-2 text-3xl sm:text-4xl font-extrabold text-primary">{g.hpLabel}</div>
                <div className="mt-3 text-sm font-semibold text-primary group-hover:underline">
                  Xem máy lạnh →
                </div>
              </Link>
            )
          })}
        </div>

        <p className="text-center text-sm text-gray-500 mt-6">
          Phòng nhiều nắng, vách kính hoặc đông người nên chọn dư một nấc.
        </p>
      </div>
    </section>
  )
}
