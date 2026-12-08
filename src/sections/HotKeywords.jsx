import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import useInView from '../hooks/useInView'
import { useCatalog } from '../context/CatalogContext'

// Popular-search keyword cloud. Brand keywords come from the live catalog
// (may-lanh subcategories, same order as the brand row on /may-lanh), so
// only brands that actually exist are shown. Fallback list verified
// against the live catalog 12/2026, used while the catalog is loading.
// Generic terms are checked against the search matcher (every token must
// appear in a product name/brand): "máy lạnh giá rẻ" and "máy lạnh 2 chiều"
// match nothing, so they are NOT used.
const FALLBACK_BRANDS = [
  'Daikin',
  'Mitsubishi Electric',
  'Panasonic',
  'Toshiba',
  'LG',
  'Samsung',
  'Casper',
  'Funiki',
  'Nagakawa',
]
const GENERIC_KEYWORDS = [
  'máy lạnh 1hp',
  'máy lạnh 1.5hp',
  'máy lạnh 2hp',
  'máy lạnh inverter',
]
const MAX_BRAND_CHIPS = 9

export default function HotKeywords() {
  const [headRef, headIn] = useInView()
  const [cloudRef, cloudIn] = useInView()
  const { subcategories } = useCatalog()

  const brandKeywords = useMemo(() => {
    const fromCatalog = (subcategories || [])
      .filter((s) => s.parentSlug === 'may-lanh' && s.label)
      .map((s) => s.label)
      .slice(0, MAX_BRAND_CHIPS)
    return fromCatalog.length > 0 ? fromCatalog : FALLBACK_BRANDS
  }, [subcategories])

  const keywords = [...brandKeywords, ...GENERIC_KEYWORDS]

  return (
    <section className="py-10 bg-white">
      <div className="max-w-7xl mx-auto px-4">
        <div ref={headRef} className={`text-center mb-8 fade-up ${headIn ? 'in-view' : ''}`}>
          <span className="text-primary font-semibold text-xs uppercase tracking-widest">Tìm kiếm phổ biến</span>
          <h2 className="text-2xl md:text-3xl font-bold mt-1 text-gray-800">Mọi người cũng tìm kiếm</h2>
        </div>

        <div ref={cloudRef} className={`flex flex-wrap justify-center gap-2 sm:gap-3 fade-up ${cloudIn ? 'in-view' : ''}`}>
          {keywords.map((keyword, i) => (
            <Link
              key={keyword}
              to={`/tim-kiem?q=${encodeURIComponent(keyword)}`}
              className="rounded-full border border-gray-200 bg-gray-50 px-4 py-2 text-sm font-medium text-gray-700 hover:border-primary hover:bg-primary hover:text-white transition-colors"
              style={{ transitionDelay: `${i * 30}ms` }}
            >
              {keyword}
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
