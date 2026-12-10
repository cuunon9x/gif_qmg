import { useEffect, useState } from 'react'
import ProductCard from '../components/ProductCard'
import useInView from '../hooks/useInView'
import { useCatalog } from '../context/CatalogContext'
import { fetchProductPage } from '../lib/productApi'

export default function FeaturedProducts() {
  const [headRef, headIn] = useInView()
  const [gridRef, gridIn] = useInView()
  const { products, loading } = useCatalog()
  // Homepage shows at most 10 featured products (12/2026, user request):
  // 2 full rows of the 5-column grid. The rest stay featured in admin and
  // are still reachable from the category pages.
  // Lazy catalog (12/2026): first paint uses the prerendered featured
  // products; a background fetch keeps prices fresh without downloading
  // the whole catalog.
  const [featuredProducts, setFeaturedProducts] = useState(() =>
    (products || []).filter((p) => p.featured).slice(0, 10),
  )
  useEffect(() => {
    const ctrl = new AbortController()
    fetchProductPage({ featured: true, limit: 10 }, ctrl.signal)
      .then((data) => setFeaturedProducts(data.products))
      .catch(() => {})
    return () => ctrl.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <section className="py-10 bg-white">
      <div className="max-w-7xl mx-auto px-4">
        <div ref={headRef} className={`text-center mb-10 fade-up ${headIn ? 'in-view' : ''}`}>
          <span className="text-primary font-semibold text-xs uppercase tracking-widest">Sản phẩm nổi bật</span>
          <h2 className="text-2xl md:text-3xl font-bold mt-1 text-gray-800">Gợi ý từ QMG</h2>
          <p className="text-gray-500 text-sm mt-2 max-w-lg mx-auto">
            Thương hiệu nổi bật: Daikin, Mitsubishi, Panasonic, Toshiba, Midea — chọn sản phẩm phù hợp công trình của bạn.
          </p>
        </div>

        <div ref={gridRef} className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 fade-up ${gridIn ? 'in-view' : ''}`}>
          {!loading && featuredProducts.map((p, i) => (
            <ProductCard
              key={p.id}
              product={p}
              className=""
              style={{ transitionDelay: `${i * 60}ms` }}
            />
          ))}
          {loading && <p className="col-span-full text-center text-sm text-gray-500">Đang tải sản phẩm...</p>}
        </div>
      </div>
    </section>
  )
}
