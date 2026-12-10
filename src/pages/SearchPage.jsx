import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ProductCard from '../components/ProductCard'
import { fetchProductPage, buildProductQuery, FETCH_DEBOUNCE_MS } from '../lib/productApi'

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

export default function SearchPage() {
  const [params] = useSearchParams()
  const q = params.get('q') || ''
  const [brand, setBrand] = useState('all')
  const [band, setBand] = useState('all')
  const [hp, setHp] = useState('all')
  const [inverterOnly, setInverterOnly] = useState(false)
  const [sort, setSort] = useState('featured')
  // Server-side search (12/2026): results are fetched from the API
  // (paginated) instead of matching the full in-memory catalog, so a
  // search only downloads the products it shows. Filter facet options
  // come from the server too (facets), computed from the search matches.
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [facets, setFacets] = useState({ hp: [], area: [], hasInverter: false, brands: [], priceByHp: [] })
  const [page, setPage] = useState(1)
  const [listLoading, setListLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [listError, setListError] = useState('')
  const [retryTick, setRetryTick] = useState(0)
  const abortRef = useRef(null)
  const timerRef = useRef(null)
  const reqIdRef = useRef(0)
  const lastFetchedKeyRef = useRef(null)
  const prevParamsRef = useRef(null)

  // Reset filters whenever the query changes
  useEffect(() => {
    setBrand('all')
    setBand('all')
    setHp('all')
    setInverterOnly(false)
    setPage(1)
  }, [q])

  // A filter/sort change always restarts from the first page.
  useEffect(() => { setPage(1) }, [brand, band, hp, inverterOnly, sort])

  // Server-side search fetch. The query text is debounced 500ms so typing
  // does not fire one request per keystroke; discrete filter/sort changes
  // and "Load more" fire one request per action. A superseded in-flight
  // request is aborted and its response ignored.
  useEffect(() => {
    const params = { q, brand, band, hp, inverter: inverterOnly, sort, page }
    const prev = prevParamsRef.current
    // "Typed" = the query text changed (the filter reset that follows a
    // new query is a consequence of it, not a separate discrete action).
    const qChanged = prev !== null && prev.q !== params.q
    const queryKey = buildProductQuery({ ...params, limit: PAGE_SIZE })
    if (queryKey === lastFetchedKeyRef.current) return
    const doFetch = () => {
      if (abortRef.current) abortRef.current.abort()
      const ctrl = new AbortController()
      abortRef.current = ctrl
      const myId = ++reqIdRef.current
      lastFetchedKeyRef.current = queryKey
      prevParamsRef.current = params
      const isAppend = params.page > 1
      if (isAppend) setLoadingMore(true)
      else setListLoading(true)
      setListError('')
      fetchProductPage({ ...params, limit: PAGE_SIZE }, ctrl.signal)
        .then((data) => {
          if (ctrl.signal.aborted || myId !== reqIdRef.current) return
          setFacets(data.facets)
          setTotal(data.total)
          setItems((cur) => (isAppend ? [...cur, ...data.products] : data.products))
        })
        .catch((err) => {
          if (ctrl.signal.aborted || err?.name === 'AbortError') return
          if (myId !== reqIdRef.current) return
          setListError(err?.message || 'Không tải được sản phẩm')
        })
        .finally(() => {
          if (myId !== reqIdRef.current) return
          if (isAppend) setLoadingMore(false)
          else setListLoading(false)
        })
    }
    if (qChanged) {
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(doFetch, FETCH_DEBOUNCE_MS)
    } else {
      if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null }
      doFetch()
    }
    return () => {
      if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null }
      if (abortRef.current) abortRef.current.abort()
    }
  }, [q, brand, band, hp, inverterOnly, sort, page, retryTick])

  const retryList = () => {
    lastFetchedKeyRef.current = null
    setRetryTick((t) => t + 1)
  }

  const brands = facets.brands
  const hpOpts = facets.hp
  const showInverter = facets.hasInverter
  const visible = items
  const hasActiveFilter = brand !== 'all' || band !== 'all' || hp !== 'all' || inverterOnly

  return (
    <div className="max-w-7xl mx-auto px-4 pt-28 pb-16">
      <h1 className="text-2xl font-bold text-gray-800">
        Kết quả cho &ldquo;{q}&rdquo;
      </h1>
      <p className="text-sm text-gray-500 mt-1">
        {listLoading && items.length === 0 ? 'Đang tìm kiếm...' : `${total} sản phẩm • Hiển thị ${visible.length}/${total}`}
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
        {brands.map((b) => {
          // Brand filter value: the int id (12/2026 migration) when the
          // facet carries one, else the slug. The backend accepts both.
          const value = b.id != null ? String(b.id) : b.slug
          return (
            <button
              key={b.slug}
              type="button"
              onClick={() => setBrand(value)}
              className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors ${brand === value ? 'bg-primary text-white' : 'bg-gray-100 text-gray-700 hover:bg-primary-light hover:text-primary'}`}
            >
              {b.label}
            </button>
          )
        })}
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
      {listLoading && items.length === 0 && !listError ? (
        <p className="text-center text-gray-500 py-16">Đang tải danh mục...</p>
      ) : listError && items.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-lg font-semibold text-gray-700">Không tải được sản phẩm</p>
          <p className="text-sm text-gray-500 mt-2">{listError}</p>
          <button
            type="button"
            onClick={retryList}
            className="inline-block mt-5 bg-primary text-white text-sm font-semibold px-5 py-2.5 rounded-full hover:bg-primary-dark transition-colors"
          >
            Thử lại
          </button>
        </div>
      ) : total === 0 ? (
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
          {total > visible.length && (
            <div className="text-center mt-8">
              <button
                type="button"
                onClick={() => setPage((p) => p + 1)}
                disabled={loadingMore}
                className="bg-primary text-white font-semibold px-6 py-2.5 rounded-full hover:bg-primary-dark transition-colors disabled:opacity-60"
              >
                {loadingMore ? 'Đang tải...' : `Xem thêm (còn ${total - visible.length} sản phẩm)`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
