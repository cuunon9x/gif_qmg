import { Link } from 'react-router-dom'
import useInView from '../hooks/useInView'
import { useCatalog } from '../context/CatalogContext'
import { ARTICLES } from '../lib/articles'

export default function BlogPreview() {
  const [headRef, headIn] = useInView()
  const [gridRef, gridIn] = useInView()
  const { articles } = useCatalog()
  const posts = (articles.length ? articles : ARTICLES).slice(0, 3)

  return (
    <section className="py-10 bg-white">
      <div className="max-w-7xl mx-auto px-4">
        <div ref={headRef} className={`flex items-end justify-between mb-10 fade-up ${headIn ? 'in-view' : ''}`}>
          <div>
            <span className="text-primary font-semibold text-xs uppercase tracking-widest">Tin Tức</span>
            <h2 className="text-2xl md:text-3xl font-bold mt-1 text-gray-800">Kiến Thức HVAC & Điện Lạnh</h2>
          </div>
          <Link to="/tin-tuc" className="hidden sm:block text-primary text-sm font-semibold hover:underline">
            Xem tất cả →
          </Link>
        </div>

        <div ref={gridRef} className={`grid grid-cols-1 sm:grid-cols-3 gap-6 fade-up ${gridIn ? 'in-view' : ''}`}>
          {posts.map((p, i) => (
            <article
              key={p.slug}
              className="group bg-white rounded-2xl border border-gray-100 overflow-hidden hover:shadow-lg transition-shadow"
              style={{ transitionDelay: `${i * 80}ms` }}
            >
              <Link to={`/tin-tuc/${p.slug}`} className="block">
                <div className="overflow-hidden aspect-video bg-gray-100">
                  <img src={p.image} alt={p.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />
                </div>
                <div className="p-5">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[10px] font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-full">{p.category}</span>
                    <span className="text-gray-400 text-xs">{p.date}</span>
                  </div>
                  <h3 className="font-bold text-gray-800 text-sm leading-snug mb-2 line-clamp-2 group-hover:text-primary transition-colors">{p.title}</h3>
                  <p className="text-gray-500 text-xs leading-relaxed line-clamp-3">{p.excerpt}</p>
                </div>
              </Link>
            </article>
          ))}
        </div>

        <div className="text-center mt-8 sm:hidden">
          <Link to="/tin-tuc" className="inline-block bg-primary text-white font-bold px-6 py-3 rounded-full text-sm shadow hover:bg-primary-dark transition-colors">
            Xem tất cả tin tức →
          </Link>
        </div>
      </div>
    </section>
  )
}
