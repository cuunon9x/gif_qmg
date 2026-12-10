import { useEffect, useRef, useState } from 'react'
import ProductCard from '../components/ProductCard'
import { useCatalog } from '../context/CatalogContext'
import { fetchProductPage } from '../lib/productApi'

export default function BestSellers() {
  const { products, loading } = useCatalog()
  const trackRef = useRef(null)

  // Lazy catalog (12/2026): first paint uses the prerendered bestsellers;
  // a background fetch keeps prices fresh without downloading the whole
  // catalog.
  const [best, setBest] = useState(() =>
    [...(products || [])]
      .filter((p) => (Number(p.soldCount) || 0) > 0)
      .sort((a, b) => (Number(b.soldCount) || 0) - (Number(a.soldCount) || 0))
      .slice(0, 8),
  )
  useEffect(() => {
    const ctrl = new AbortController()
    fetchProductPage({ sort: 'bestseller', limit: 8 }, ctrl.signal)
      .then((data) => setBest(data.products))
      .catch(() => {})
    return () => ctrl.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (loading || best.length === 0) return null

  function scrollBy(dir) {
    trackRef.current?.scrollBy({ left: dir * 340, behavior: 'smooth' })
  }

  return (
    <section className="py-10 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-end justify-between mb-6">
          <div>
            <span className="text-primary font-semibold text-xs uppercase tracking-widest">Bán chạy nhất</span>
            <h2 className="text-2xl md:text-3xl font-bold mt-1 text-gray-800">Khách mua nhiều nhất</h2>
          </div>
          <div className="hidden sm:flex gap-2">
            <button
              type="button"
              onClick={() => scrollBy(-1)}
              aria-label="Cuộn sang trái"
              className="w-10 h-10 rounded-full bg-white border border-gray-200 text-gray-700 hover:bg-primary hover:text-white hover:border-primary transition-colors text-xl leading-none"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => scrollBy(1)}
              aria-label="Cuộn sang phải"
              className="w-10 h-10 rounded-full bg-white border border-gray-200 text-gray-700 hover:bg-primary hover:text-white hover:border-primary transition-colors text-xl leading-none"
            >
              ›
            </button>
          </div>
        </div>
        <div
          ref={trackRef}
          className="-mx-4 px-4 flex gap-3 sm:gap-5 overflow-x-auto pb-3 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {best.map((p) => (
            <div key={p.slug} className="snap-start shrink-0 w-[46%] sm:w-[260px]">
              <ProductCard product={p} />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
