import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import useInView from '../hooks/useInView'
import { useCatalog } from '../context/CatalogContext'
import { minPriceNum } from '../lib/search'
import { formatVND } from '../lib/price'
import { fetchProductPage } from '../lib/productApi'
import { cloudinaryOptimized } from '../lib/cloudinary'

const CAT_STYLES = {
  'may-lanh':  { bg: 'from-blue-500 to-cyan-400',    text: 'text-blue-50' },
  'tu-lanh':   { bg: 'from-sky-600 to-blue-400',     text: 'text-sky-50'  },
  'may-giat':  { bg: 'from-indigo-500 to-violet-400', text: 'text-indigo-50' },
  'tivi':      { bg: 'from-gray-700 to-gray-500',     text: 'text-gray-50' },
  'gia-dung':  { bg: 'from-emerald-500 to-teal-400',  text: 'text-emerald-50' },
  'dich-vu':   { bg: 'from-primary to-primary-dark',  text: 'text-white'   },
}
const DEFAULT_STYLE = { bg: 'from-primary to-primary-dark', text: 'text-white' }

// Free Unsplash stock photos for categories with no product photo.
// (Local uploads were not possible in this browser session, so the
// direct Unsplash URLs are used instead.)
const STOCK_PHOTOS = {
    'tu-lanh': 'https://images.unsplash.com/photo-1484154218962-a197022b5858?fm=jpg&q=80&w=1200&auto=format&fit=crop',
    'may-giat': 'https://images.unsplash.com/photo-1622473590925-e3616c0a41bf?fm=jpg&q=80&w=1200&auto=format&fit=crop',
    'tivi': 'https://images.unsplash.com/photo-1774716925810-e923c8206ed5?fm=jpg&q=80&w=1200&auto=format&fit=crop',
    'gia-dung': 'https://images.unsplash.com/photo-1654064754916-e3edeb09c042?fm=jpg&q=80&w=1200&auto=format&fit=crop',
    'dich-vu': 'https://images.unsplash.com/photo-1792799888905-8696bd32a11a?fm=jpg&q=80&w=1200&auto=format&fit=crop',
}

// Photo for a category card: the cheapest product's photo (from the
// per-category stats), else the stock photo, else null (gradient only).
function photoForCategory(slug, categoryStats) {
  return categoryStats?.[slug]?.photo || STOCK_PHOTOS[slug] || null
}

export default function CategoryNav() {
  const [ref, inView] = useInView()
  const { categories, subcategories, categoryStats, setCategoryStats, loading } = useCatalog()

  // Lazy catalog (12/2026): count / min price / photo per parent category
  // come from the prerendered categoryStats (first paint). A background
  // refresh keeps them fresh without downloading the whole catalog — one
  // tiny request per parent category (cheapest product + total count).
  useEffect(() => {
    const parents = (categories || []).filter((c) => !c.isService)
    if (!parents.length) return
    const ctrl = new AbortController()
    Promise.all(
      parents.map((cat) =>
        fetchProductPage({ category: cat.slug, limit: 1, sort: 'priceAsc' }, ctrl.signal)
          .then((data) => {
            const cheapest = (data.products || [])[0] || null
            if (!cheapest) return null
            return {
              slug: cat.slug,
              stat: {
                count: data.total,
                minPrice: minPriceNum(cheapest),
                photo: (Array.isArray(cheapest.images) && cheapest.images[0]) || cheapest.image || null,
              },
            }
          })
          .catch(() => null),
      ),
    ).then((results) => {
      const next = {}
      for (const r of results) if (r) next[r.slug] = r.stat
      if (Object.keys(next).length) {
        setCategoryStats((cur) => ({ ...(cur || {}), ...next }))
      }
    })
    return () => ctrl.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories.length])

  // Only non-service parent cats + service at end
  const productCats = categories.filter(c => !c.isService).sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
  const serviceCat  = categories.filter(c => c.isService)
  const ordered = [...productCats, ...serviceCat]

  return (
    <section className="py-12 sm:py-10 bg-primary-light">
      <div className="max-w-7xl mx-auto px-4">
        <div ref={ref} className="text-center mb-8 sm:mb-10">
          <span className="text-primary font-semibold text-xs uppercase tracking-widest">Danh Mục</span>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold mt-1 text-gray-800">
            Khám Phá Sản Phẩm &amp; Dịch Vụ
          </h2>
        </div>

        {loading ? (
          <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="rounded-2xl bg-gray-200 animate-pulse aspect-square" />
            ))}
          </div>
        ) : (
          <div className={`grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4 fade-up ${inView ? 'in-view' : ''}`}>
            {ordered.map((cat, i) => {
              const style = CAT_STYLES[cat.slug] || DEFAULT_STYLE
              const subCount = subcategories.filter(s => s.parentSlug === cat.slug).length
              const photo = photoForCategory(cat.slug, categoryStats)
              const stat = categoryStats?.[cat.slug] || null
              const catCount = stat ? stat.count : 0
              const minPrice = stat ? (Number(stat.minPrice) || 0) : 0
              return (
                <Link
                  key={cat.slug}
                  to={`/${cat.slug}`}
                  style={{ transitionDelay: `${i * 60}ms` }}
                  className={`group relative flex flex-col items-start justify-end gap-1 overflow-hidden rounded-2xl bg-gradient-to-br ${style.bg} ${style.text}
                    p-4 sm:p-5 aspect-square shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-300`}
                >
                  {photo && (
                    <img src={cloudinaryOptimized(photo, 800)} alt={cat.label} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" aria-hidden="true" />
                  <h3 className="relative font-bold text-xs sm:text-sm leading-tight line-clamp-2 text-white">{cat.label}</h3>
                  {subCount > 0 && (
                    <span className="relative text-[10px] sm:text-xs opacity-75 hidden sm:block">
                      {subCount} thương hiệu
                    </span>
                  )}
                  {!cat.isService && catCount > 0 && (
                    <span className="relative text-[10px] sm:text-xs opacity-90 font-semibold hidden sm:block">
                      {catCount} sản phẩm{minPrice > 0 ? ` · Từ ${formatVND(minPrice)}` : ''}
                    </span>
                  )}
                  {!cat.isService && catCount === 0 && (
                    <span className="relative text-[10px] sm:text-xs opacity-75 hidden sm:block">
                      Sắp có hàng
                    </span>
                  )}
                  {cat.isService && (
                    <span className="relative text-[10px] sm:text-xs opacity-75 hidden sm:block">Tư vấn miễn phí</span>
                  )}
                </Link>
              )
            })}
          </div>
        )}

        {/* Brand chips row (mobile-friendly horizontal scroll) */}
        {/* {!loading && (
          <div className="mt-6 sm:mt-8 overflow-x-auto pb-1 -mx-4 px-4">
            <div className="flex gap-2 w-max">
              {subcategories
                .filter(s => s.parentSlug === 'may-lanh')
                .map(sub => (
                  <Link
                    key={sub.slug}
                    to={`/${sub.slug}`}
                    className="shrink-0 px-3 py-1.5 bg-white rounded-full text-xs font-semibold text-gray-700 shadow-sm hover:bg-primary hover:text-white transition-colors border border-gray-100"
                  >
                    {sub.label}
                  </Link>
                ))}
            </div>
          </div>
        )} */}
      </div>
    </section>
  )
}
