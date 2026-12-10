import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ProductCard from '../components/ProductCard'
import { useCatalog } from '../context/CatalogContext'
import CategoryFilterGroups from '../components/CategoryFilterGroups'
import CategoryFilterSheet from '../components/CategoryFilterSheet'
import { AREA_BUCKETS, BANDS, SORTS } from '../lib/categoryFilters'
import { formatVND } from '../lib/price'
import { fetchProductPage, buildProductQuery, FETCH_DEBOUNCE_MS } from '../lib/productApi'
import { subIntId, categoryKeysOf } from '../lib/subcategory'
import UiIcon from '../components/UiIcon'
import { cloudinaryOptimized } from '../lib/cloudinary'

// "Load more" batch size (12/2026): 20 = 10 full rows on mobile (2 cols)
// and 4 full rows on desktop (xl: 5 cols), so the first batch — and every
// next batch — always ends on a complete row. (No number in 18–24 fits
// all three breakpoints 2/3/5; 20 fits the two the shop is used on:
// phone + desktop. The md 3-col layout ends one batch with 2 spare
// items, which is harmless.)
const PAGE_SIZE = 20

export default function CategoryPage({ category, childSlugs, parentCat, subCat }) {
  const { products: initialProducts, categoryStats, subcategories } = useCatalog()
  const [searchParams, setSearchParams] = useSearchParams()
  const [sheetOpen, setSheetOpen] = useState(false)
  // Buying guide (AC only): collapsed by default — shows up to the
  // 20–30m² row, the rest behind "Xem thêm".
  const [guideExpanded, setGuideExpanded] = useState(false)

  // Server-side listing (12/2026): products are fetched from the API
  // (paginated) instead of slicing the full in-memory catalog, so the page
  // only downloads the products it shows. Filter facet options come from
  // the server too (facets), computed from the whole category.
  // First paint uses the prerendered first-20 products (per-page
  // initialData) so the grid is visible immediately; the fetch below
  // then refreshes them from the live API for price freshness.
  const initialItems = (() => {
    const list = Array.isArray(initialProducts) ? initialProducts : []
    if (!list.length) return []
    // The page covers these subcategories: the child brands of a parent
    // page, or the single brand of a brand page. A product belongs when
    // its category matches one of them — categoryKeysOf covers both the
    // int id (after the 12/2026 migration) and the old slug form.
    const relevant = childSlugs && childSlugs.length
      ? subcategories.filter((s) => childSlugs.includes(s.slug))
      : subcategories.filter((s) => s.slug === category)
    const allowed = new Set([category])
    for (const s of relevant) {
      for (const k of categoryKeysOf(s)) allowed.add(k)
    }
    return list.every((p) => allowed.has(String(p?.category))) ? list : []
  })()
  const [items, setItems] = useState(initialItems)
  const [total, setTotal] = useState(() => {
    const statCount = categoryStats?.[category]?.count
    if (typeof statCount === 'number' && statCount > 0) return statCount
    // Brand page (no parent stat): if the embedded list is short of a
    // full page it is the whole brand, so its length is the total.
    if (initialItems.length > 0 && initialItems.length < PAGE_SIZE) return initialItems.length
    return 0
  })
  const [facets, setFacets] = useState({ hp: [], area: [], hasInverter: false, brands: [], priceByHp: [] })
  const [page, setPage] = useState(1)
  const [listLoading, setListLoading] = useState(initialItems.length === 0)
  const [loadingMore, setLoadingMore] = useState(false)
  const [listError, setListError] = useState('')
  const [retryTick, setRetryTick] = useState(0)
  const abortRef = useRef(null)
  const timerRef = useRef(null)
  const reqIdRef = useRef(0)
  const lastFetchedKeyRef = useRef(null)
  const prevParamsRef = useRef(null)

  useEffect(() => { window.scrollTo(0, 0) }, [category])

  // Parent category: the server resolves it to all child brand slugs;
  // a brand page is just its own slug. (The category is passed through
  // as the `category` query param.)
  const isParent = Boolean(parentCat)

  // Data fetching uses the int id (12/2026 migration): a brand page
  // fetches by the brand's int id; a parent page fetches by the parent
  // slug (the server resolves it to all child brands). Falls back to the
  // URL slug when the id is not known yet (pre-migration data).
  const fetchCategory = subCat && subIntId(subCat) != null ? String(subIntId(subCat)) : category

  // Filter + sort state lives in the URL (Festivo's useFilterUrl pattern):
  // defaults are omitted, so a clean category URL stays clean and every
  // filtered view is shareable and Back-button friendly.
  const sort = searchParams.get('sort') || 'featured'
  const band = searchParams.get('price') || 'all'
  const hp = searchParams.get('hp') || 'all'
  const inverter = searchParams.get('inverter') === '1'
  const areaParam = searchParams.get('area')
  const area = AREA_BUCKETS.some((b) => b.id === areaParam) ? areaParam : 'all'
  // Manual price range (VND): only positive integers count; anything else
  // is treated as unset so a bad link never filters everything out.
  const parsePriceParam = (v) => {
    if (v == null || !/^\d+$/.test(v)) return null
    const n = Number(v)
    return n > 0 ? n : null
  }
  const minNum = parsePriceParam(searchParams.get('min'))
  const maxNum = parsePriceParam(searchParams.get('max'))
  const values = { sort, band, hp, inverter, area, min: minNum != null ? String(minNum) : '', max: maxNum != null ? String(maxNum) : '' }

  const update = (patch) => {
    const next = new URLSearchParams(searchParams)
    for (const [key, value] of Object.entries(patch)) {
      const param = key === 'band' ? 'price' : key
      const isPriceRange = key === 'min' || key === 'max'
      const invalidPrice = isPriceRange && (value === '' || !/^\d+$/.test(String(value)) || Number(value) <= 0)
      if (value === null || value === undefined || value === '' || value === 'all' || value === 'featured' || value === false || invalidPrice) {
        next.delete(param)
      } else {
        next.set(param, key === 'inverter' ? '1' : value)
      }
    }
    setSearchParams(next)
    // A filter/sort change always restarts from the first page.
    setPage(1)
  }

  // Clear all filters, keep the sort (Festivo's clearAll).
  const clearAll = () => {
    const next = new URLSearchParams(searchParams)
    next.delete('price')
    next.delete('hp')
    next.delete('inverter')
    next.delete('area')
    next.delete('min')
    next.delete('max')
    setSearchParams(next)
    setPage(1)
  }

  // Brands of this parent category, for the top logo row (kiểu FPT Shop):
  // only brands with a logo image are shown; a brand without a logo is
  // simply not in the row. On a brand (sub) page the row is hidden.
  const brands = useMemo(() => {
    if (!isParent) return []
    return subcategories
      .filter((s) => s.parentSlug === category && s.image)
      .map((b) => ({
        id: b.slug,
        label: b.label,
        image: b.image,
      }))
  }, [isParent, subcategories, category])

  // Filter facet options + buying-guide price table come from the server
  // (facets), computed from the whole category — the same values the page
  // used to derive from the full in-memory catalog.
  const hpOpts = facets.hp
  const showInverter = facets.hasInverter
  const areaOpts = facets.area
  const priceByHp = facets.priceByHp

  // Reset the listing when the category changes (the fetch below then
  // loads page 1 of the new category).
  useEffect(() => {
    setPage(1)
    setItems([])
    setTotal(0)
    setFacets({ hp: [], area: [], hasInverter: false, brands: [], priceByHp: [] })
    setListError('')
  }, [category])

  // Server-side listing fetch. Discrete selections (HP, Inverter, area,
  // band, sort, category) and "Load more" fire one request per action.
  // Typed price input (min/max) is debounced 500ms so typing does not
  // fire one request per keystroke. A superseded in-flight request is
  // aborted and its response ignored, so a slow earlier response never
  // overwrites newer results.
  useEffect(() => {
    const params = { category: fetchCategory, sort, band, hp, inverter, area, min: minNum, max: maxNum, page }
    const prev = prevParamsRef.current
    // "Typed" = only the min/max price changed since the last fetch.
    const onlyMinMaxChanged = prev !== null &&
      prev.category === params.category &&
      prev.sort === params.sort &&
      prev.band === params.band &&
      prev.hp === params.hp &&
      prev.inverter === params.inverter &&
      prev.area === params.area &&
      prev.page === params.page &&
      (prev.min !== params.min || prev.max !== params.max)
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
    if (onlyMinMaxChanged) {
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
  }, [category, fetchCategory, sort, band, hp, inverter, area, minNum, maxNum, page, retryTick])

  const retryList = () => {
    lastFetchedKeyRef.current = null
    setRetryTick((t) => t + 1)
  }

  const visibleProducts = items
  const remaining = total - items.length

  const priceRangeLabel = minNum != null && maxNum != null
    ? `${formatVND(minNum)} – ${formatVND(maxNum)}`
    : minNum != null ? `Từ ${formatVND(minNum)}` : `Đến ${formatVND(maxNum)}`
  const activeCount = (band !== 'all' ? 1 : 0) + (hp !== 'all' ? 1 : 0) + (inverter ? 1 : 0) + (area !== 'all' ? 1 : 0) + ((minNum != null || maxNum != null) ? 1 : 0)
  const hasActiveFilter = activeCount > 0

  const activeChips = [
    ...(band !== 'all' ? [{ label: BANDS.find((b) => b.id === band)?.label || band, remove: () => update({ band: 'all' }) }] : []),
    ...(hp !== 'all' ? [{ label: hpOpts.find((h) => h.id === hp)?.label || `${hp} HP`, remove: () => update({ hp: 'all' }) }] : []),
    ...(inverter ? [{ label: 'Inverter', remove: () => update({ inverter: false }) }] : []),
    ...(area !== 'all' ? [{ label: areaOpts.find((a) => a.id === area)?.label || area, remove: () => update({ area: 'all' }) }] : []),
    ...((minNum != null || maxNum != null) ? [{ label: priceRangeLabel, remove: () => update({ min: '', max: '' }) }] : []),
  ]

  const catInfo = parentCat || subCat || {}
  const isAC = isParent ? category === 'may-lanh' : subCat?.parentSlug === 'may-lanh'
  const showArea = isAC

  // Price range per HP segment for the buying guide below comes from the
  // server facets (computed from the whole category), never hardcoded.

  // First page still loading and nothing to show yet (the catalog itself
  // is already loaded by CategoryOrService, so this only waits on the
  // product list fetch).
  if (listLoading && items.length === 0 && !listError) return <div className="pt-20 mt-20 text-center text-2xl py-20 text-gray-500">Đang tải dữ liệu...</div>

  return (
    <main className="pt-20 min-h-screen">

      {/* Hero — kiểu FPT Shop: chữ ở trên, ảnh danh mục là banner full-width
          bên dưới (ảnh lấy từ trường `image` của danh mục cha; chỉ hiện ở
          trang danh mục cha, danh mục nào chưa có ảnh thì hero chỉ có chữ).
          Ảnh hiện NGUYÊN KHỔ, không crop: banner ngang thì hiện đủ chiều
          ngang, vì vậy khung ảnh không cố định tỉ lệ. */}
      <div className="bg-gradient-to-r from-primary to-primary-dark text-white py-12 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-3 mb-2 text-sm text-white/70">
            <Link to="/" className="hover:text-white transition-colors">Trang chủ</Link>
            <span>›</span>
            {subCat && (
              <>
                <Link to={`/${subCat.parentSlug}`} className="hover:text-white transition-colors capitalize">
                  {subCat.parentSlug.replace(/-/g, ' ')}
                </Link>
                <span>›</span>
              </>
            )}
            <span className="text-white font-medium">{catInfo.label || category}</span>
          </div>
          <h1 className="text-2xl md:text-4xl font-extrabold">
            {isParent ? `${catInfo.label} – Tất cả thương hiệu` : `Máy lạnh ${catInfo.label || category}`}
          </h1>
          {catInfo.description && (
            <p className="text-white/80 text-sm mt-2 max-w-xl">{catInfo.description}</p>
          )}
          {isParent && parentCat?.image && (
            <img
              src={cloudinaryOptimized(parentCat.image, 1200)}
              alt={catInfo.label || category}
              className="mt-6 w-full rounded-2xl"
            />
          )}
        </div>
      </div>

      {/* Brand logo row — kiểu FPT Shop: hàng logo trên đầu trang danh mục,
          mỗi logo là một link tới trang riêng của hãng đó. Chỉ hiện ở trang
          danh mục cha (ở trang hãng thì ẩn, giống FPT). */}
      {isParent && brands.length > 0 && (
        <div className="max-w-7xl mx-auto px-4 pt-6 lg:pt-8">
          <div className="flex flex-wrap gap-2 sm:gap-4">
            {brands.map((b) => (
              <Link
                key={b.id}
                to={`/${b.id}`}
                aria-label={b.label}
                className="flex h-7 w-[calc(20%-6.4px)] items-center justify-center rounded-md border border-gray-200 bg-white transition-colors hover:border-primary sm:h-[50px] sm:w-[130px] sm:rounded-lg"
              >
                <img
                  src={cloudinaryOptimized(b.image, 200)}
                  alt={b.label}
                  loading="lazy"
                  className="max-h-5 max-w-[85%] object-contain sm:max-h-7 sm:max-w-[76px]"
                />
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 py-6 lg:py-10 flex items-start gap-6">
        {/* Filter sidebar — desktop only (Festivo: sticky card, own scroll) */}
        <aside aria-label="Bộ lọc" className="hidden lg:block w-60 shrink-0 sticky top-[92px] max-h-[calc(100vh-108px)] overflow-y-auto rounded-2xl border border-gray-100 bg-white p-5">
          <h2 className="text-base font-bold text-gray-800 mb-1">Bộ lọc</h2>
          <CategoryFilterGroups
            values={values}
            update={update}
            hpOptions={hpOpts}
            showInverter={showInverter}
            areaOptions={areaOpts}
            showArea={showArea}
            idPrefix="d"
          />
        </aside>

        <section aria-label="Sản phẩm" className="min-w-0 flex-1">
          {/* Mobile quick chips + Sort & Filter button (Festivo's MobileFilterBar) */}
          <div className="lg:hidden -mx-4 px-4 flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-gray-800 bg-white px-4 text-[13px] font-medium text-gray-800"
            >
              Sắp xếp &amp; Lọc
              {activeCount > 0 && (
                <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] text-white" aria-label={`${activeCount} lọc đang bật`}>
                  {activeCount}
                </span>
              )}
            </button>
            {showInverter && (
              <QuickChip active={inverter} onClick={() => update({ inverter: !inverter })}>Inverter</QuickChip>
            )}
            <QuickChip active={band === 'under10'} onClick={() => update({ band: band === 'under10' ? 'all' : 'under10' })}>Dưới 10 triệu</QuickChip>
            {hpOpts.slice(0, 3).map((h) => (
              <QuickChip key={h.id} active={hp === h.id} onClick={() => update({ hp: hp === h.id ? 'all' : h.id })}>{h.label}</QuickChip>
            ))}
          </div>

          {/* Count + sort */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <p className="m-0 text-sm text-gray-500" aria-live="polite">{listLoading && items.length === 0 ? 'Đang tải...' : `${total} sản phẩm`}</p>
            <div className="hidden lg:block">
              <label htmlFor="d-sort" className="flex items-center gap-2 text-sm text-gray-700">
                <span className="shrink-0 font-medium">Sắp xếp:</span>
                <select
                  id="d-sort"
                  value={sort}
                  onChange={(e) => update({ sort: e.target.value })}
                  className="h-10 rounded-full border border-gray-300 bg-white px-4 text-sm text-gray-800"
                >
                  {SORTS.map((o) => (
                    <option key={o.id} value={o.id}>{o.label}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Active filter chips */}
          {hasActiveFilter && (
            <div className="flex flex-wrap items-center gap-2 pb-4">
              {activeChips.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={c.remove}
                  aria-label={`Bỏ lọc ${c.label}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-gray-800 bg-white px-3.5 text-[13px] text-gray-800"
                >
                  {c.label} <span aria-hidden="true">×</span>
                </button>
              ))}
              <button type="button" onClick={clearAll} className="h-9 border-0 bg-transparent text-[13px] text-gray-600 underline underline-offset-4">
                Xóa lọc
              </button>
            </div>
          )}

          {/* Products grid — NO scroll-reveal gate here (12/2026): the grid
              used to be wrapped in `fade-up` + useInView(threshold 0.15),
              so on mobile it stayed opacity:0 until 15% of the whole grid
              was visible — with 33 products the grid is ~5,000px tall, so
              the first screen below the count was blank white and products
              only appeared after scrolling a full screen further (and
              would never appear at all once the catalog grows past ~40).
              Product listings are the page's core content: render them
              immediately, like FPT/DMX category pages. */}
          {listError && items.length === 0 ? (
            <div className="text-center py-20 text-gray-400">
              <p className="text-lg font-medium text-gray-700">Không tải được sản phẩm</p>
              <p className="text-sm mt-1">{listError}</p>
              <button
                type="button"
                onClick={retryList}
                className="mt-4 bg-primary text-white text-sm font-semibold px-5 py-2.5 rounded-full hover:bg-primary-dark transition-colors"
              >
                Thử lại
              </button>
            </div>
          ) : (
            <>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
            {visibleProducts.map(p => <ProductCard key={p.id} product={p} />)}
          </div>
          {remaining > 0 && (
            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={() => setPage((p) => p + 1)}
                disabled={loadingMore}
                className="w-full sm:w-auto inline-flex h-11 items-center justify-center rounded-full border-2 border-primary bg-white px-8 text-sm font-bold text-primary hover:bg-primary hover:text-white transition-colors disabled:opacity-60"
              >
                {loadingMore ? 'Đang tải...' : `Xem thêm ${remaining} sản phẩm`}
              </button>
              <p className="mt-2 text-xs text-gray-400">Đang hiển thị {items.length} / {total} sản phẩm</p>
            </div>
          )}
          {total === 0 && !listLoading && (
            <div className="text-center py-20 text-gray-400">
              <div className="mb-4 text-gray-300"><UiIcon name="package" className="h-12 w-12" /></div>
              <p className="text-lg font-medium">{hasActiveFilter ? 'Không có sản phẩm phù hợp bộ lọc' : 'Chưa có sản phẩm trong danh mục này'}</p>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="mt-4 bg-primary text-white text-sm font-semibold px-5 py-2.5 rounded-full hover:bg-primary-dark transition-colors"
                >
                  Xóa lọc
                </button>
              )}
            </div>
          )}
            </>
          )}
        </section>
      </div>

      {/* Buying guide (air conditioners only): room area ↔ HP, Inverter,
          installation notes from the site's install policy, and a price
          range per HP segment computed at runtime from the live products
          on this page (never hardcoded). */}
      {isAC && (
        <section className="py-12 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4">
            <h2 className="text-xl md:text-2xl font-bold text-gray-800 mb-2 text-center">Hướng dẫn chọn máy lạnh</h2>
            <p className="text-gray-500 text-sm mb-6 text-center">Vài điểm nhanh giúp bạn chọn đúng máy cho phòng của mình.</p>
            <div className="max-w-3xl mx-auto">
              <h3 className="text-lg font-bold text-gray-800 mt-8 mb-2 first:mt-0">Chọn công suất theo diện tích phòng</h3>
              <p className="text-sm text-gray-600 leading-relaxed mb-3">
                Công suất máy lạnh nên vừa với diện tích phòng: máy nhỏ hơn phòng phải chạy hết công suất mà vẫn không đủ mát,
                máy lớn hơn nhiều thì tốn điện. Bảng dưới đây là gợi ý chung của QMG.
              </p>
              <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white mb-3">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-gray-100 text-left text-gray-700">
                      <th className="px-4 py-2.5 font-semibold">Diện tích phòng</th>
                      <th className="px-4 py-2.5 font-semibold">Công suất gợi ý</th>
                    </tr>
                  </thead>
                  <tbody className="text-gray-600">
                    <tr className="border-t border-gray-100"><td className="px-4 py-2.5">Dưới 15m²</td><td className="px-4 py-2.5 font-semibold text-gray-800">1HP</td></tr>
                    <tr className="border-t border-gray-100"><td className="px-4 py-2.5">15–20m²</td><td className="px-4 py-2.5 font-semibold text-gray-800">1.5HP</td></tr>
                    <tr className="border-t border-gray-100"><td className="px-4 py-2.5">20–30m²</td><td className="px-4 py-2.5 font-semibold text-gray-800">2HP</td></tr>
                    {guideExpanded && (
                      <tr className="border-t border-gray-100"><td className="px-4 py-2.5">30–40m²</td><td className="px-4 py-2.5 font-semibold text-gray-800">2.5HP</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              {guideExpanded && (
                <>
              <p className="text-sm text-gray-600 leading-relaxed">
                Phòng nhiều nắng hoặc đông người nên chọn dư một nấc. Bạn cũng có thể lọc nhanh theo diện tích ở bộ lọc bên trên.
              </p>

              <h3 className="text-lg font-bold text-gray-800 mt-8 mb-2">Máy Inverter có tiết kiệm điện không?</h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                Máy Inverter tự điều chỉnh công suất theo nhiệt độ phòng nên chạy êm và tiết kiệm điện hơn khi dùng nhiều giờ mỗi ngày.
                Nếu máy chạy gần như cả ngày, Inverter thường là lựa chọn đáng tiền; còn phòng ít dùng thì máy thường đã đủ.
              </p>

              <h3 className="text-lg font-bold text-gray-800 mt-8 mb-2">Lắp đặt cần lưu ý gì?</h3>
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-gray-600 leading-relaxed">
                <li>QMG hiện chỉ hỗ trợ lắp đặt tại khu vực Hồ Chí Minh (Bình Dương) với các đơn hàng nhà bán tự vận chuyển.</li>
                <li>Máy lạnh được miễn phí lắp đặt cơ bản nếu khách hàng đã có sẵn đường nước thoát; có tính phí nếu phát sinh đi đường nước.</li>
                <li>Khách có nhu cầu lắp đặt có tính phí, vui lòng liên hệ chatbot để được báo giá và thời gian lắp đặt chi tiết.</li>
                <li>Khách có thể lựa chọn đơn vị lắp đặt khác và vẫn được hưởng đầy đủ chế độ bảo hành của sản phẩm. Tuy nhiên, nếu trong quá trình sử dụng phát sinh lỗi và hãng xác định nguyên nhân do quá trình lắp đặt, khách sẽ phải liên hệ đơn vị lắp đặt đó để được bảo hành.</li>
              </ul>

              {priceByHp.length > 0 && (
                <>
                  <h3 className="text-lg font-bold text-gray-800 mt-8 mb-2">Giá máy lạnh theo công suất</h3>
                  <p className="text-sm text-gray-600 leading-relaxed mb-3">
                    Khoảng giá tham khảo theo các sản phẩm máy lạnh đang có trên trang này — giá tính theo từng model, chưa gồm phí lắp đặt phát sinh.
                  </p>
                  <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white mb-3">
                    <table className="w-full border-collapse text-sm">
                      <thead>
                        <tr className="bg-gray-100 text-left text-gray-700">
                          <th className="px-4 py-2.5 font-semibold">Công suất</th>
                          <th className="px-4 py-2.5 font-semibold">Giá tham khảo</th>
                        </tr>
                      </thead>
                      <tbody className="text-gray-600">
                        {priceByHp.map((row) => (
                          <tr key={row.id} className="border-t border-gray-100">
                            <td className="px-4 py-2.5 font-semibold text-gray-800">{row.label}</td>
                            <td className="px-4 py-2.5">
                              {row.min === row.max ? formatVND(row.min) : `${formatVND(row.min)} – ${formatVND(row.max)}`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-xs text-gray-400 leading-relaxed">
                    Giá được tính tự động từ danh mục hiện tại trên trang; giá thực tế theo từng model và có thể thay đổi.
                  </p>
                </>
              )}

              <p className="text-sm text-gray-600 leading-relaxed mt-8">
                QMG khảo sát vị trí, lắp đặt tận nơi và hỗ trợ bảo hành. Gọi 0938 777 888 để được tư vấn công suất và báo giá.
              </p>
                </>
              )}
              <div className="text-center mt-6">
                <button
                  type="button"
                  onClick={() => setGuideExpanded((v) => !v)}
                  className="inline-flex items-center gap-1.5 border-2 border-primary text-primary font-bold px-5 py-2 rounded-full text-sm hover:bg-primary-light transition-colors"
                >
                  {guideExpanded ? 'Thu gọn ▲' : 'Xem thêm ▼'}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* CTA */}
      <div className="bg-primary-light py-10 px-4 text-center">
        <h3 className="text-xl font-bold text-gray-800 mb-2">Không tìm thấy sản phẩm phù hợp?</h3>
        <p className="text-gray-500 text-sm mb-4">Liên hệ ngay để được tư vấn và báo giá theo yêu cầu riêng.</p>
        <a href="tel:0938777888"
          className="inline-flex items-center gap-2 bg-primary text-white font-bold px-7 py-3 rounded-full hover:bg-primary-dark transition-colors text-sm">
          <UiIcon name="phone" className="h-4 w-4" />Nhận báo giá miễn phí
        </a>
      </div>

      <CategoryFilterSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        values={values}
        update={update}
        clearAll={clearAll}
        hpOptions={hpOpts}
        showInverter={showInverter}
        areaOptions={areaOpts}
        showArea={showArea}
        resultCount={total}
      />
    </main>
  )
}

function QuickChip({ active, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-[13px] font-medium transition-colors ${active ? 'border-primary bg-primary text-white' : 'border-gray-200 bg-white text-gray-700'}`}
    >
      {children}
    </button>
  )
}
