import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCatalog } from '../context/CatalogContext'
import ProductCard from '../components/ProductCard'
import { saleInfo } from '../lib/search'
import { fetchProductPage } from '../lib/productApi'

export default function MobileFeaturedProducts() {
  const { products, loading } = useCatalog()
  // Mobile shows 3 rows of the 2-column grid (12/2026, user request):
  // 6 products, instead of the old 3-item horizontal swipe.
  // Lazy catalog (12/2026): first paint uses the prerendered featured
  // products; a background fetch keeps prices fresh without downloading
  // the whole catalog.
  const [featured, setFeatured] = useState(() =>
    (products || []).filter((p) => p.featured && saleInfo(p).discount <= 0).slice(0, 6),
  )
  useEffect(() => {
    const ctrl = new AbortController()
    fetchProductPage({ featured: true, limit: 20 }, ctrl.signal)
      .then((data) =>
        setFeatured(data.products.filter((p) => saleInfo(p).discount <= 0).slice(0, 6)),
      )
      .catch(() => {})
    return () => ctrl.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <section className="sm:hidden py-10 bg-white border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-end justify-between gap-4 mb-5">
          <div>
            <div className="text-xs uppercase tracking-widest text-gray-500">Sản phẩm nổi bật</div>
            <h3 className="text-xl font-extrabold text-gray-800 mt-1">Gợi ý nhanh</h3>
          </div>
          <Link to="/may-lanh" className="text-primary text-sm font-semibold hover:underline">
            Xem tất cả
          </Link>
        </div>

        {loading ? (
          <div className="text-center text-sm text-gray-500 py-10">Đang tải sản phẩm...</div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {featured.map(p => (
              <ProductCard key={p.id} product={p} className="shadow-sm" />
            ))}
            {featured.length === 0 && (
              <div className="col-span-full text-center text-sm text-gray-500 py-10">Chưa có sản phẩm nổi bật.</div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
