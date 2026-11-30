import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import useInView from '../hooks/useInView'
import { useCatalog } from '../context/CatalogContext'
import { ARTICLES, getArticle, relatedArticles, parseArticleBody } from '../lib/articles'

function RelatedCard({ a }) {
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

export default function ArticlePage() {
  const { slug } = useParams()
  const { articles, refreshSiteContent } = useCatalog()

  // Admin-managed content, refreshed live on every visit (no redeploy needed).
  useEffect(() => { refreshSiteContent() }, [])

  const list = articles.length ? articles : ARTICLES
  const article = list.find((a) => a.slug === slug) || getArticle(slug)

  if (!article) {
    return (
      <main className="pt-20 min-h-screen">
        <section className="py-16 bg-white">
          <div className="max-w-3xl mx-auto px-4 text-center">
            <h1 className="text-2xl font-bold text-gray-800">Không tìm thấy bài viết</h1>
            <p className="text-gray-500 text-sm mt-3">Bài viết này không tồn tại hoặc đã được gỡ bỏ.</p>
            <Link to="/tin-tuc" className="inline-block mt-6 bg-primary text-white font-bold px-6 py-3 rounded-full text-sm shadow hover:bg-primary-dark transition-colors">
              Xem tất cả tin tức
            </Link>
          </div>
        </section>
      </main>
    )
  }

  const sections = parseArticleBody(article.body)
  const related = relatedArticles(slug, 3)
  const shareUrl = `https://dienmayqmg.com/tin-tuc/${article.slug}`
  const fbShare = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`

  return (
    <main className="pt-20 min-h-screen">
      <article className="py-10 bg-white">
        <div className="max-w-3xl mx-auto px-4">
          <nav className="text-xs text-gray-400 mb-6">
            <Link to="/" className="hover:text-primary">Trang chủ</Link>
            {' / '}
            <Link to="/tin-tuc" className="hover:text-primary">Tin tức</Link>
            {' / '}
            <span className="text-gray-600">{article.category}</span>
          </nav>

          <div className="flex items-center gap-2 mb-3">
            <span className="text-[10px] font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-full">{article.category}</span>
            <span className="text-gray-400 text-xs">{article.date}</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-800 leading-snug">{article.title}</h1>
          <p className="text-gray-500 leading-relaxed mt-4">{article.excerpt}</p>

          <img src={article.image} alt={article.title} className="w-full aspect-video object-cover rounded-2xl mt-6" />

          <div className="mt-8 space-y-8">
            {sections.map((s, i) => (
              <section key={i}>
                {s.heading && <h2 className="text-xl font-bold text-gray-800 mb-3">{s.heading}</h2>}
                {s.paragraphs.map((p, j) => (
                  <p key={j} className="text-gray-600 leading-relaxed mb-3 text-[15px]">{p}</p>
                ))}
                {s.list.length > 0 && (
                  <ul className="list-disc pl-5 space-y-1.5 text-[15px] text-gray-600 leading-relaxed">
                    {s.list.map((item, j) => (
                      <li key={j}>{item}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 mt-10 pt-6 border-t border-gray-100">
            <span className="text-sm font-bold text-gray-700">Chia sẻ bài viết:</span>
            <a href={fbShare} target="_blank" rel="noreferrer" className="bg-[#1877F2] text-white text-sm font-bold px-4 py-2 rounded-full hover:opacity-90 transition-opacity">
              Facebook
            </a>
            <a href={`https://zalo.me/share?url=${encodeURIComponent(shareUrl)}`} target="_blank" rel="noreferrer" className="bg-[#0068FF] text-white text-sm font-bold px-4 py-2 rounded-full hover:opacity-90 transition-opacity">
              Zalo
            </a>
          </div>

          <div className="bg-primary-light rounded-2xl p-6 mt-8 text-center">
            <h2 className="font-bold text-gray-800">Cần tư vấn máy lạnh hoặc thi công?</h2>
            <p className="text-gray-600 text-sm mt-2 leading-relaxed">
              Đội ngũ QMG HVAC khảo sát miễn phí và báo giá rõ ràng trước khi thi công.
            </p>
            <div className="flex flex-wrap justify-center gap-3 mt-4">
              <a href="tel:0938777888" className="bg-primary text-white font-bold px-6 py-3 rounded-full text-sm shadow hover:bg-primary-dark transition-colors">
                Gọi 0938 777 888
              </a>
              <Link to="/dich-vu" className="bg-white text-primary font-bold px-6 py-3 rounded-full text-sm shadow border border-primary hover:bg-primary-light transition-colors">
                Xem dịch vụ thi công
              </Link>
            </div>
          </div>
        </div>
      </article>

      {related.length > 0 && (
        <section className="py-10 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4">
            <h2 className="text-xl md:text-2xl font-bold text-gray-800 mb-6">Bài viết liên quan</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {related.map((a) => (
                <RelatedCard key={a.slug} a={a} />
              ))}
            </div>
            <div className="text-center mt-8">
              <Link to="/tin-tuc" className="inline-block bg-primary text-white font-bold px-6 py-3 rounded-full text-sm shadow hover:bg-primary-dark transition-colors">
                Xem tất cả tin tức →
              </Link>
            </div>
          </div>
        </section>
      )}
    </main>
  )
}
