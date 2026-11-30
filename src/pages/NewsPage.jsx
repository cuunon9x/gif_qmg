import { useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import useInView from '../hooks/useInView'
import { useCatalog } from '../context/CatalogContext'
import { ARTICLES, ARTICLE_CATEGORIES } from '../lib/articles'

function ArticleCard({ a }) {
  const [ref, inView] = useInView()
  return (
    <article ref={ref} className={`fade-up ${inView ? 'in-view' : ''} group bg-white rounded-2xl border border-gray-100 overflow-hidden hover:shadow-lg transition-shadow`}>
      <Link to={`/tin-tuc/${a.slug}`} className="block">
        <div className="overflow-hidden aspect-video bg-gray-100">
          <img src={a.image} alt={a.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />
        </div>
        <div className="p-5">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-full">{a.category}</span>
            <span className="text-gray-400 text-xs">{a.date}</span>
          </div>
          <h3 className="font-bold text-gray-800 text-sm leading-snug mb-2 line-clamp-2 group-hover:text-primary transition-colors">{a.title}</h3>
          <p className="text-gray-500 text-xs leading-relaxed line-clamp-3">{a.excerpt}</p>
        </div>
      </Link>
    </article>
  )
}

export default function NewsPage() {
  const [headRef, headIn] = useInView()
  const { articles, refreshSiteContent } = useCatalog()
  const [params, setParams] = useSearchParams()
  const activeCat = params.get('danh-muc') || 'all'

  // Admin-managed content, refreshed live on every visit (no redeploy needed).
  useEffect(() => { refreshSiteContent() }, [])

  const list = articles.length ? articles : ARTICLES
  const filtered = useMemo(
    () => (activeCat === 'all' ? list : list.filter((a) => a.category === activeCat)),
    [list, activeCat],
  )
  const featured = activeCat === 'all' ? filtered[0] : null
  const rest = featured ? filtered.slice(1) : filtered

  function setCat(cat) {
    if (cat === 'all') setParams({}, { replace: true })
    else setParams({ 'danh-muc': cat }, { replace: true })
  }

  return (
    <main className="pt-20 min-h-screen">
      <section className="py-10 bg-white">
        <div className="max-w-7xl mx-auto px-4">
          <div ref={headRef} className={`text-center mb-8 fade-up ${headIn ? 'in-view' : ''}`}>
            <span className="text-primary font-semibold text-xs uppercase tracking-widest">Tin Tức</span>
            <h1 className="text-2xl md:text-3xl font-bold mt-1 text-gray-800">Kiến Thức HVAC & Điện Lạnh</h1>
            <p className="text-gray-500 text-sm mt-3 leading-relaxed max-w-2xl mx-auto">
              Kinh nghiệm chọn máy, sử dụng, vệ sinh và bảo trì máy lạnh, tủ lạnh, hệ thống HVAC
              — chia sẻ thực tế từ đội ngũ kỹ thuật QMG HVAC.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2 mb-8">
            <button
              onClick={() => setCat('all')}
              className={`px-4 py-2 rounded-full text-sm font-bold transition-colors ${activeCat === 'all' ? 'bg-primary text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              Tất cả ({list.length})
            </button>
            {ARTICLE_CATEGORIES.map((cat) => {
              const n = list.filter((a) => a.category === cat).length
              if (!n) return null
              return (
                <button
                  key={cat}
                  onClick={() => setCat(cat)}
                  className={`px-4 py-2 rounded-full text-sm font-bold transition-colors ${activeCat === cat ? 'bg-primary text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                  {cat} ({n})
                </button>
              )
            })}
          </div>

          {featured && (
            <Link to={`/tin-tuc/${featured.slug}`} className="group grid md:grid-cols-2 gap-0 bg-white rounded-2xl border border-gray-100 overflow-hidden hover:shadow-lg transition-shadow mb-8">
              <div className="overflow-hidden aspect-video md:aspect-auto md:min-h-[280px] bg-gray-100">
                <img src={featured.image} alt={featured.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              </div>
              <div className="p-6 md:p-8 flex flex-col justify-center">
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-[10px] font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-full">{featured.category}</span>
                  <span className="text-gray-400 text-xs">{featured.date}</span>
                  <span className="text-[10px] font-bold bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">Nổi bật</span>
                </div>
                <h2 className="font-bold text-gray-800 text-xl leading-snug mb-3 group-hover:text-primary transition-colors">{featured.title}</h2>
                <p className="text-gray-500 text-sm leading-relaxed line-clamp-3">{featured.excerpt}</p>
                <span className="text-primary text-sm font-semibold mt-4">Đọc bài viết →</span>
              </div>
            </Link>
          )}

          {rest.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {rest.map((a) => (
                <ArticleCard key={a.slug} a={a} />
              ))}
            </div>
          ) : (
            <p className="text-center text-gray-400 text-sm py-10">
              Chưa có bài viết trong mục này.
            </p>
          )}
        </div>
      </section>
    </main>
  )
}
