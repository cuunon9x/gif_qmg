import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useCatalog } from '../context/CatalogContext'
import ProductCard from '../components/ProductCard'
import { matchProducts, minPriceNum, saleInfo, brandOf } from '../lib/search'
import { hasInverter, hpOptions, matchesHp } from '../lib/categoryFilters'

const PAGE_SIZE = 20

const SORTS = [
  { id: 'featured', label: 'Nổi bật' },
  { id: 'newest', label: 'Mới nhất' },
  { id: 'bestseller', label: 'Bán chạy' },
  { id: 'priceAsc', label: 'Giá tăng dần' },
  { id: 'priceDesc', label: 'Giá giảm dần' },
  { id: 'discount', label: 'Giảm nhiều nhất' },
]

const BANDS = [
  { id: 'all', label: 'Mọi mức giá' },
  { id: 'under10', label: 'Dưới 10 triệu' },
  { id: '10to15', label: '10 – 15 triệu' },
  { id: 'over15', label: 'Trên 15 triệu' },
]

function bandOf(price) {
  if (price < 10000000) return 'under10'
  if (price <= 15000000) return '10to15'
  return 'over15'
}

// Same "Mới nhất" helper as lib/categoryFilters (this page keeps its own
// local SORTS/sort logic — see the duplication note in categoryFilters).
function tsOf(p) {
  const t = Date.parse(p?.createdAt || '')
  return Number.isFinite(t) ? t : 0
}

export default function SearchPage() {
  const [params] = useSearchParams()
  const q = params.get('q') || ''
  const { products, categories, subcategories, loading } = useCatalog()
  const [brand, setBrand] = useState('all')
  const [band, setBand] = useState('all')
  const [hp, setHp] = useState('all')
  const [inverterOnly, setInverterOnly] = useState(false)
  const [sort, setSort] = useState('featured')
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

  // Reset filters whenever the query changes
  useEffect(() => {
    setBrand('all')
    setBand('all')
    setHp('all')
    setInverterOnly(false)
    setVisibleCount(PAGE_SIZE)
  }, [q])

  const results = useMemo(
    () => matchProducts(products, subcategories, categories, q),
    [products, subcategories, categories, q],
  )

  const brands = useMemo(() => {
    const map = new Map()
    results.forEach((p) => {
      const b = brandOf(p, subcategories)
      if (b && !map.has(b.slug)) map.set(b.slug, b.label)
    })
    return [...map.entries()].map(([slug, label]) => ({ slug, label }))
  }, [results, subcategories])

  // HP + Inverter filters, same helpers as the category pages.
  const hpOpts = useMemo(() => hpOptions(results), [results])
  const showInverter = useMemo(() => results.some(hasInverter), [results])

  const filtered = useMemo(() => {
    const list = results.filter((p) => {
      if (brand !== 'all' && p.category !== brand) return false
      if (band !== 'all' && bandOf(minPriceNum(p)) !== band) return false
      if (hp !== 'all' && !matchesHp(p, hp)) return false
      if (inverterOnly && !hasInverter(p)) return false
      return true
    })
    if (sort === 'newest') return [...list].sort((a, b) => tsOf(b) - tsOf(a) || (Number(b.id) || 0) - (Number(a.id) || 0))
    if (sort === 'bestseller') return [...list].sort((a, b) => (Number(b.soldCount) || 0) - (Number(a.soldCount) || 0))
    if (sort === 'priceAsc') return [...list].sort((a, b) => minPriceNum(a) - minPriceNum(b))
    if (sort === 'priceDesc') return [...list].sort((a, b) => minPriceNum(b) - minPriceNum(a))
    if (sort === 'discount') return [...list].sort((a, b) => saleInfo(b).discount - saleInfo(a).discount)
    return list
  }, [results, brand, band, hp, inverterOnly, sort])

  const visible = filtered.slice(0, visibleCount)
  const hasActiveFilter = brand !== 'all' || band !== 'all' || hp !== 'all' || inverterOnly

  return (
    <div className="max-w-7xl mx-auto px-4 pt-28 pb-16">
      <h1 className="text-2xl font-bold text-gray-800">
        Kết quả cho &ldquo;{q}&rdquo;
      </h1>
      <p className="text-sm text-gray-500 mt-1">
        {loading ? 'Đang tìm kiếm...' : `${filtered.length} sản phẩm • Hiển thị ${visible.length}/${filtered.length}`}
      </p>

      {/* Filter chips */}
      <div className="flex flex-wrap items-center gap-2 mt-5">
        <button
          type="button"
          onClick={() => setBrand('all')}
          className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors ${brand === 'all' ? 'bg-primary text-white' : 'bg-gray-100 text-gray-700 hover:bg-primary-light hover:text-primary'}`}
        >
          Tất cả hãng
        </button>
        {brands.map((b) => (
          <button
            key={b.slug}
            type="button"
            onClick={() => setBrand(b.slug)}
            className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors ${brand === b.slug ? 'bg-primary text-white' : 'bg-gray-100 text-gray-700 hover:bg-primary-light hover:text-primary'}`}
          >
            {b.label}
          </button>
        ))}
        <span className="w-px h-6 bg-gray-200 mx-1 hidden sm:block" />
        {BANDS.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => setBand(b.id)}
            className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors ${band === b.id ? 'bg-primary text-white' : 'bg-gray-100 text-gray-700 hover:bg-primary-light hover:text-primary'}`}
          >
            {b.label}
          </button>
        ))}
        {hpOpts.length > 0 && (
          <>
            <span className="w-px h-6 bg-gray-200 mx-1 hidden sm:block" />
            <button
              type="button"
              onClick={() => setHp('all')}
              className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors ${hp === 'all' ? 'bg-primary text-white' : 'bg-gray-100 text-gray-700 hover:bg-primary-light hover:text-primary'}`}
            >
              Mọi công suất
            </button>
            {hpOpts.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => setHp(h.id)}
                className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors ${hp === h.id ? 'bg-primary text-white' : 'bg-gray-100 text-gray-700 hover:bg-primary-light hover:text-primary'}`}
              >
                {h.label}
              </button>
            ))}
          </>
        )}
        {showInverter && (
          <button
            type="button"
            onClick={() => setInverterOnly((v) => !v)}
            aria-pressed={inverterOnly}
            className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors ${inverterOnly ? 'bg-primary text-white' : 'bg-gray-100 text-gray-700 hover:bg-primary-light hover:text-primary'}`}
          >
            Chỉ máy Inverter
          </button>
        )}
        {hasActiveFilter && (
          <button
            type="button"
            onClick={() => { setBrand('all'); setBand('all'); setHp('all'); setInverterOnly(false) }}
            className="px-3 py-1.5 text-sm font-semibold text-red-500 hover:text-red-600"
          >
            ✕ Xóa lọc
          </button>
        )}
      </div>

      {/* Sort row */}
      <div className="flex flex-wrap items-center gap-4 mt-4 pb-4 border-b border-gray-100">
        <span className="text-sm font-semibold text-gray-700">Sắp xếp:</span>
        {SORTS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSort(s.id)}
            className={`text-sm transition-colors ${sort === s.id ? 'text-primary font-bold underline underline-offset-4' : 'text-gray-500 hover:text-primary'}`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Results */}
      {loading ? (
        <p className="text-center text-gray-500 py-16">Đang tải danh mục...</p>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-lg font-semibold text-gray-700">Không tìm thấy sản phẩm cho &ldquo;{q}&rdquo;</p>
          <p className="text-sm text-gray-500 mt-2">Thử từ khóa khác, ví dụ &ldquo;máy lạnh&rdquo;, &ldquo;panasonic&rdquo; hoặc &ldquo;1hp&rdquo;.</p>
          <Link to="/may-lanh" className="inline-block mt-5 bg-primary text-white text-sm font-semibold px-5 py-2.5 rounded-full hover:bg-primary-dark transition-colors">
            Xem tất cả máy lạnh
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 mt-6">
            {visible.map((p) => (
              <ProductCard key={p.slug} product={p} />
            ))}
          </div>
          {filtered.length > visibleCount && (
            <div className="text-center mt-8">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="bg-primary text-white font-semibold px-6 py-2.5 rounded-full hover:bg-primary-dark transition-colors"
              >
                Xem thêm (còn {filtered.length - visibleCount} sản phẩm)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
