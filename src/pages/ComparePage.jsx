import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useCatalog } from '../context/CatalogContext'
import { useCart } from '../context/CartContext'
import {
  COMPARE_MIN,
  compareUrl,
  parseCompareParam,
  useCompare,
} from '../context/CompareContext'
import { SHARED_SPEC_FIELDS, VARIANT_SPEC_FIELDS } from '../lib/compareSpecs'
import { parseDescription } from '../lib/description'
import { cloudinaryOptimized } from '../lib/cloudinary'
import { displayPrice, discountPercent, formatSoldCount, formatVND } from '../lib/price'
import { fetchProductsBySlugs } from '../lib/productApi'
import UiIcon from '../components/UiIcon'

// Compare page (FPT Shop style): /so-sanh?sp=slug:variantId-vs-slug:variantId
// Products are COLUMNS, attributes are ROWS. The URL is the source of
// truth — a shared link rebuilds the same table (and the tray).
// Each column compares one VARIANT (capacity): the header has a variant
// selector, so "1HP Panasonic vs 1.5HP Daikin" works. Empty cells show
// "—" (no data entered yet — never invented).
// Max 3 products, min 2 (enforced by the tray); same parent category
// only — a column from another category is dropped.
//
// Mobile (< md) follows FPT Shop's mobile compare page, NOT a scrolling
// table: product cards sit side by side (2–3 columns, no horizontal
// scroll), spec rows are stacked — label on its own line with a dashed
// rule, values in columns below — the two spec groups switch via tabs
// ("Thông số nổi bật" / "Thông tin chi tiết"), and once the product
// cards scroll under the fixed navbar a compact bar (prices + checkbox
// + tabs) sticks to the top. Desktop (md+) keeps the table, plus its
// own compact sticky bar (name + price + remove + diff checkbox) once
// the table header scrolls under the navbar — same showSticky state,
// the scroll handler picks whichever header is actually rendered
// (mobile cards grid or desktop thead).
// Colours stay QMG blue (primary #0057A8) throughout — FPT's red is
// NOT used (user decision 2026-12-02): blue buttons, blue active tab,
// blue highlight bar, blue "So sánh ngay" in the tray.

function fieldLabel(fields, key) {
  return fields.find((f) => f.key === key)?.label || key
}

function specOf(col, key, level) {
  const src = level === 'shared' ? col.product?.sharedSpecs : col.variant?.structuredSpecs
  const v = src?.[key]
  return typeof v === 'string' ? v.trim() : ''
}

function capacityText(col) {
  const label = col.variant?.label || ''
  const btu = specOf(col, 'btu', 'variant')
  if (!label) return btu ? `${btu} BTU` : ''
  return btu ? `${label} – ${btu} BTU` : label
}

// "Đặc điểm nổi bật" of one column, from the variant's free-text specs
// (the "ĐẶC ĐIỂM NỔI BẬT" bullets typed in the admin technical
// description — e.g. Wi-Fi, Turbo, Self Clean). Measurement bullets are
// dropped: they duplicate the structured rows (capacity, power, noise,
// sizes). One "• ..." line per feature, "\n"-joined — cells render it
// with whitespace-pre-line. Empty string when the variant has no usable
// bullets (cell shows "—", like every other empty value).
function featuresOf(col) {
  const parsed = parseDescription(col.variant?.specs || '')
  if (!parsed || parsed.mode !== 'list') return ''
  const items = parsed.items
    .map((it) => it.replace(/^[-•*–+]\s*/, '').trim())
    .filter((it) => it && !/^(công suất|độ ồn|kích thước)\b/i.test(it))
    .filter((it) => /[a-zà-ỹ]/.test(it))
  return items.map((it) => `• ${it}`).join('\n')
}

// One spec row on mobile: label on its own line (bold + dashed rule),
// values in a grid below — FPT mobile style.
function MobileSpecRow({ label, columns, get }) {
  return (
    <div className="py-3 border-b border-gray-100 last:border-b-0">
      <div className="flex items-baseline gap-2">
        <span className="font-bold text-gray-800 text-sm shrink-0">{label}</span>
        <span className="flex-1 border-b border-dashed border-gray-300" />
      </div>
      <div
        className="grid gap-2 mt-1.5"
        style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
      >
        {columns.map((col) => {
          const v = get(col)
          return (
            <div key={col.product.slug} className="text-sm text-gray-800 break-words whitespace-pre-line">
              {v || <span className="text-gray-300">—</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function ComparePage() {
  const { subcategories } = useCatalog()
  const { items: trayItems, setItems } = useCompare()
  const { add, buildCartKey } = useCart()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const sp = searchParams.get('sp') || ''
  // Lazy catalog (12/2026): the compared products (at most 3, from the
  // ?sp= URL) are fetched individually by slug instead of downloading
  // the whole catalog. Subcategories (parent/brand labels) still come
  // from the context — they are small.
  const [fetchedBySlug, setFetchedBySlug] = useState(new Map())
  const [fetching, setFetching] = useState(false)
  useEffect(() => {
    const slugs = parseCompareParam(sp).map((it) => it.slug).filter(Boolean)
    if (!slugs.length) { setFetchedBySlug(new Map()); setFetching(false); return undefined }
    const ctrl = new AbortController()
    let cancelled = false
    setFetching(true)
    fetchProductsBySlugs(slugs, ctrl.signal)
      .then((map) => { if (!cancelled) setFetchedBySlug(map) })
      .catch(() => {})
      .finally(() => { if (!cancelled) setFetching(false) })
    return () => { cancelled = true; ctrl.abort() }
  }, [sp])
  const [diffOnly, setDiffOnly] = useState(false)
  const [addedSlug, setAddedSlug] = useState('')
  // Mobile (FPT style): active spec tab + compact sticky header.
  const [activeTab, setActiveTab] = useState('highlight')
  const [showSticky, setShowSticky] = useState(false)
  const [openGroups, setOpenGroups] = useState({ goods: true, specs: true })
  const [exporting, setExporting] = useState(false)
  const cardsRef = useRef(null)
  const tableHeadRef = useRef(null)
  const today = new Date().toLocaleDateString('vi-VN')

  const bySlug = fetchedBySlug
  const parentOf = useMemo(() => {
    const m = new Map((subcategories || []).map((s) => [s.slug, s.parentSlug || '']))
    return (product) => m.get(product?.category) || ''
  }, [subcategories])
  const brandOf = useMemo(() => {
    const m = new Map((subcategories || []).map((s) => [s.slug, s.label || s.slug]))
    return (product) => m.get(product?.category) || ''
  }, [subcategories])

  // Resolve the URL into columns: { product, variant }.
  const columns = useMemo(() => {
    const parsed = parseCompareParam(sp)
    if (!parsed.length) return []
    const out = []
    for (const { slug, variantId } of parsed) {
      const product = bySlug.get(slug)
      if (!product) continue
      const variants = Array.isArray(product.variants) ? product.variants : []
      const variant = variants.find((v) => v?.id === variantId) || variants[0] || null
      out.push({ product, variant, variantId: variant?.id || '' })
    }
    // Same parent category only (first column decides).
    if (out.length > 1 && subcategories.length) {
      const parent = parentOf(out[0].product)
      if (parent) return out.filter((col) => parentOf(col.product) === parent)
    }
    return out
  }, [sp, bySlug, parentOf, subcategories.length])

  // Keep the tray in sync with the URL, and normalise the URL when a
  // variant id was invalid (falls back to the first variant).
  useEffect(() => {
    if (!columns.length) return
    setItems(columns.map((col) => ({
      slug: col.product.slug,
      variantId: col.variantId,
      parent: parentOf(col.product),
    })))
    const canonical = columns
      .map((col) => (col.variantId ? `${col.product.slug}:${col.variantId}` : col.product.slug))
      .join('-vs-')
    if (canonical !== sp) navigate(`/so-sanh?sp=${canonical}`, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp, columns.length])

  // Show the compact sticky header (prices + checkbox, + tabs on
  // mobile) once the product header has scrolled under the fixed
  // navbar. Only one header is rendered at a time — mobile cards grid
  // or desktop thead — so pick the one with a non-zero height (a
  // display:none element reports height 0). The bars themselves are
  // md:hidden / hidden md:block, so this state is harmless on the
  // other breakpoint.
  // Navbar height is NOT a flat 64px: the fixed header is the h-16
  // nav (64px) PLUS the blue top bar (text-xs + py-1.5 = 28px) that
  // only shows on lg+ — 92px total on desktop, 64px below lg. The
  // sticky bars use top-16 lg:top-[92px] to match, and the trigger
  // threshold follows the same heights. (A top-16 bar on desktop
  // slides 28px under the header: names and ✕ hidden, only prices
  // peeking out — caught by a live browser check 2026-12-02.)
  useEffect(() => {
    if (!columns.length) return
    const onScroll = () => {
      const el = [cardsRef.current, tableHeadRef.current].find(
        (e) => e && e.getBoundingClientRect().height > 0,
      )
      if (!el) return
      const headerH = window.innerWidth >= 1024 ? 92 : 64
      setShowSticky(el.getBoundingClientRect().bottom <= headerH)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [columns.length])

  const changeVariant = (colIndex, nextVariantId) => {
    const next = columns.map((col, i) => ({
      slug: col.product.slug,
      variantId: i === colIndex ? nextVariantId : col.variantId,
    }))
    navigate(compareUrl(next), { replace: true })
  }

  const removeColumn = (colIndex) => {
    const next = columns
      .filter((_, i) => i !== colIndex)
      .map((col) => ({ slug: col.product.slug, variantId: col.variantId }))
    if (!next.length) {
      navigate('/so-sanh', { replace: true })
      return
    }
    navigate(compareUrl(next), { replace: true })
  }

  const addColumnToCart = (col) => {
    const { product, variant } = col
    const priceNum = Number(variant?.priceNum) || Number(product?.priceNum) || 0
    add({
      ...product,
      variantId: variant?.id || '',
      variantLabel: variant?.label || '',
      cartKey: buildCartKey({ slug: product?.slug, variantId: variant?.id || '' }),
      priceNum,
      price: variant?.price || product?.price,
    }, 1)
    setAddedSlug(product.slug)
    setTimeout(() => setAddedSlug(''), 2000)
  }

  // ---- Export for customers (staff workflow: compare on the site,
  // then send the file to the customer on Zalo) ----
  // PDF: window.print() + the print stylesheet in index.css (A4
  // landscape, app chrome hidden, desktop table forced on). The
  // browser's own print dialog saves the PDF, so Vietnamese text
  // and product images render correctly with no extra library.
  const handlePrint = () => window.print()

  // Excel: real .xlsx via SheetJS, loaded on demand (dynamic import
  // keeps it out of the main bundle). Same rows as the on-screen
  // table, honouring the diff-only filter.
  const handleExportExcel = async () => {
    if (!columns.length || exporting) return
    setExporting(true)
    try {
      const XLSX = await import('xlsx')
      const priceOf = (col) => Number(col.variant?.priceNum) || Number(col.product?.priceNum) || 0
      const originalOf = (col) => Number(col.variant?.originalPriceNum) || Number(col.product?.originalPriceNum) || 0
      const aoa = [
        ['BẢNG SO SÁNH SẢN PHẨM'],
        ['Quang Minh Group HVAC — dienmayqmg.com — Hotline: 0938 777 888'],
        [`Ngày xuất: ${today}`],
        [],
        ['Thông số', ...columns.map((col) => `${col.product.name}${col.variant?.label ? ` (${col.variant.label})` : ''}`)],
        ['Giá bán', ...columns.map((col) => displayPrice({ ...col.product, priceNum: priceOf(col) }))],
        ['Giá gốc', ...columns.map((col) => (originalOf(col) > priceOf(col) ? formatVND(originalOf(col)) : '—'))],
        [],
        ['THÔNG SỐ NỔI BẬT'],
        ...visibleRows(highlightRows).map((row) => [row.label, ...columns.map((col) => row.get(col) || '—')]),
        [],
        ['THÔNG TIN CHI TIẾT'],
        ...visibleRows(detailRows).map((row) => [row.label, ...columns.map((col) => row.get(col) || '—')]),
        [],
        [`Giá tham khảo ngày ${today}. Liên hệ Hotline 0938 777 888 để được tư vấn và báo giá chính xác.`],
      ]
      const ws = XLSX.utils.aoa_to_sheet(aoa)
      ws['!cols'] = [{ wch: 30 }, ...columns.map(() => ({ wch: 46 }))]
      const lastCol = columns.length
      ws['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
        { s: { r: 2, c: 0 }, e: { r: 2, c: lastCol } },
      ]
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'So sánh')
      const ymd = new Date().toISOString().slice(0, 10).replaceAll('-', '')
      XLSX.writeFile(wb, `QMG-So-sanh-san-pham-${ymd}.xlsx`)
    } finally {
      setExporting(false)
    }
  }
  const highlightRows = [
    { key: 'capacity', label: 'Công suất', get: capacityText },
    { key: 'inverterTech', label: fieldLabel(SHARED_SPEC_FIELDS, 'inverterTech'), get: (c) => specOf(c, 'inverterTech', 'shared') },
    { key: 'type', label: fieldLabel(SHARED_SPEC_FIELDS, 'type'), get: (c) => specOf(c, 'type', 'shared') },
    { key: 'roomArea', label: fieldLabel(VARIANT_SPEC_FIELDS, 'roomArea'), get: (c) => specOf(c, 'roomArea', 'variant') },
    { key: 'features', label: 'Đặc điểm nổi bật', get: featuresOf },
  ]
  const detailRows = [
    { key: 'model', label: fieldLabel(VARIANT_SPEC_FIELDS, 'model'), get: (c) => specOf(c, 'model', 'variant') },
    { key: 'gas', label: fieldLabel(SHARED_SPEC_FIELDS, 'gas'), get: (c) => specOf(c, 'gas', 'shared') },
    { key: 'origin', label: fieldLabel(SHARED_SPEC_FIELDS, 'origin'), get: (c) => specOf(c, 'origin', 'shared') },
    { key: 'warranty', label: fieldLabel(SHARED_SPEC_FIELDS, 'warranty'), get: (c) => specOf(c, 'warranty', 'shared') },
    { key: 'power', label: fieldLabel(VARIANT_SPEC_FIELDS, 'power'), get: (c) => specOf(c, 'power', 'variant') },
    { key: 'noise', label: fieldLabel(VARIANT_SPEC_FIELDS, 'noise'), get: (c) => specOf(c, 'noise', 'variant') },
    { key: 'sizeIndoor', label: fieldLabel(VARIANT_SPEC_FIELDS, 'sizeIndoor'), get: (c) => specOf(c, 'sizeIndoor', 'variant') },
    { key: 'sizeOutdoor', label: fieldLabel(VARIANT_SPEC_FIELDS, 'sizeOutdoor'), get: (c) => specOf(c, 'sizeOutdoor', 'variant') },
    { key: 'brand', label: 'Hãng', get: (c) => brandOf(c.product) },
    { key: 'rating', label: 'Đánh giá', get: (c) => (Number(c.product?.rating) > 0 ? `★ ${Number(c.product.rating).toFixed(1)}` : '') },
    { key: 'sold', label: 'Đã bán', get: (c) => formatSoldCount(c.product?.soldCount) },
  ]
  // Mobile detail tab groups (FPT: collapsible grey section headers).
  const detailGroups = [
    {
      key: 'goods',
      title: 'Thông tin hàng hóa',
      rows: detailRows.filter((r) => ['model', 'gas', 'origin', 'warranty', 'brand', 'rating', 'sold'].includes(r.key)),
    },
    {
      key: 'specs',
      title: 'Thông số vận hành',
      rows: detailRows.filter((r) => ['power', 'noise', 'sizeIndoor', 'sizeOutdoor'].includes(r.key)),
    },
  ]

  const visibleRows = (rows) => {
    if (!diffOnly) return rows
    return rows.filter((row) => {
      const values = columns.map((col) => row.get(col))
      return new Set(values).size > 1
    })
  }

  // Shared controls, rendered twice on mobile (in-flow + sticky bar).
  const diffCheckbox = (
    <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer select-none">
      <input type="checkbox" checked={diffOnly} onChange={(e) => setDiffOnly(e.target.checked)} className="w-4 h-4 accent-primary" />
      Chỉ xem điểm khác biệt
    </label>
  )
  const specTabs = (
    <>
      <button
        type="button"
        onClick={() => setActiveTab('highlight')}
        className={`flex-1 py-2.5 text-center text-sm font-bold border-b-2 ${
          activeTab === 'highlight' ? 'text-primary border-primary' : 'text-gray-500 border-transparent'
        }`}
      >
        Thông số nổi bật
      </button>
      <button
        type="button"
        onClick={() => setActiveTab('detail')}
        className={`flex-1 py-2.5 text-center text-sm font-bold border-b-2 ${
          activeTab === 'detail' ? 'text-primary border-primary' : 'text-gray-500 border-transparent'
        }`}
      >
        Thông tin chi tiết
      </button>
    </>
  )

  // Export buttons (rendered in the desktop header and in a mobile
  // row under the heading; hidden in print — the printout is the PDF).
  const exportButtons = (
    <>
      <button
        type="button"
        onClick={handlePrint}
        className="inline-flex items-center gap-1 border border-gray-300 rounded-full px-3 py-1.5 text-sm font-semibold text-gray-700 hover:border-primary hover:text-primary transition-colors whitespace-nowrap"
      >
        ↓ Xuất PDF
      </button>
      <button
        type="button"
        onClick={handleExportExcel}
        disabled={exporting}
        className="inline-flex items-center gap-1 border border-gray-300 rounded-full px-3 py-1.5 text-sm font-semibold text-gray-700 hover:border-primary hover:text-primary transition-colors whitespace-nowrap disabled:opacity-50"
      >
        {exporting ? 'Đang tạo…' : '↓ Xuất Excel'}
      </button>
    </>
  )

  if (!columns.length) {
    if (fetching) {
      return <div className="max-w-6xl mx-auto px-4 pt-28 pb-16 text-center text-gray-500">Đang tải sản phẩm…</div>
    }
    return (
      <div className="max-w-6xl mx-auto px-4 pt-28 pb-16 text-center">
        <h1 className="text-2xl font-bold text-gray-800 mb-3">So sánh sản phẩm</h1>
        <p className="text-gray-500 mb-6">Chưa có sản phẩm nào để so sánh. Chọn tối thiểu 2 sản phẩm cùng loại (tối đa 3) để xem bảng so sánh.</p>
        {trayItems.length >= COMPARE_MIN && (
          <Link
            to={compareUrl(trayItems)}
            className="inline-block bg-primary text-white font-bold px-6 py-3 rounded-full hover:bg-primary-dark mr-3"
          >
            So sánh {trayItems.length} sản phẩm đã chọn
          </Link>
        )}
        <Link to="/may-lanh" className="inline-block bg-primary text-white font-bold px-6 py-3 rounded-full hover:bg-primary-dark">
          Xem máy lạnh
        </Link>
      </div>
    )
  }

  return (
    <div className="compare-page max-w-6xl mx-auto px-3 sm:px-4 pt-24 pb-6">
      {/* Print-only shop header for the exported PDF */}
      <div className="hidden print:block mb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xl font-bold text-gray-900">QUANG MINH GROUP HVAC</div>
            <div className="text-sm text-gray-600">dienmayqmg.com — Hotline: 0938 777 888</div>
            <div className="text-sm text-gray-600">3/49 Đường Thủ Khoa Huân, Thuận Giao, TP. Hồ Chí Minh</div>
          </div>
          <div className="text-sm text-gray-600 whitespace-nowrap">Ngày xuất: {today}</div>
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mt-3">Bảng so sánh sản phẩm</h1>
      </div>

      {/* Desktop header: title + add link + export + diff checkbox on one row */}
      <div className="hidden md:flex items-center justify-between flex-wrap gap-3 mb-4 print:hidden">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-800">So sánh sản phẩm ({columns.length})</h1>
        <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
          <Link to="/may-lanh" className="text-sm font-semibold text-primary hover:underline whitespace-nowrap">＋ Thêm sản phẩm</Link>
          {exportButtons}
          {diffCheckbox}
        </div>
      </div>

      {/* Mobile header (FPT): title + add link; checkbox moves below the cards */}
      <div className="md:hidden flex items-center justify-between gap-3 mb-3 print:hidden">
        <h1 className="text-xl font-bold text-gray-800">So sánh sản phẩm ({columns.length})</h1>
        <Link to="/may-lanh" className="text-sm font-semibold text-primary hover:underline whitespace-nowrap">＋ Thêm sản phẩm</Link>
      </div>

      {/* Mobile export row */}
      <div className="md:hidden flex gap-2 mb-3 print:hidden">
        {exportButtons}
      </div>

      {/* ---- Mobile layout (FPT style) ---- */}
      <div className="md:hidden compare-print-mobile">
        {/* Product cards side by side, no horizontal scroll */}
        <div
          ref={cardsRef}
          className="grid gap-3"
          style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
        >
          {columns.map((col, i) => {
            const { product, variant } = col
            const priceNum = Number(variant?.priceNum) || Number(product?.priceNum) || 0
            const originalNum = Number(variant?.originalPriceNum) || Number(product?.originalPriceNum) || 0
            const variants = Array.isArray(product.variants) ? product.variants : []
            return (
              <div key={product.slug} className="relative bg-white rounded-xl border border-gray-200 p-2.5">
                <button
                  type="button"
                  aria-label={`Xóa ${product.name} khỏi so sánh`}
                  onClick={() => removeColumn(i)}
                  className="absolute top-2 right-2 z-10 text-gray-400 hover:text-red-600 font-bold px-1 bg-white/80 rounded"
                >
                  ✕
                </button>
                <Link to={`/san-pham/${product.slug}`}>
                  <img src={cloudinaryOptimized(product.image, 800)} alt={product.name} className="w-full aspect-square object-cover rounded-lg bg-gray-50" loading="lazy" />
                  <span className="block font-semibold text-gray-800 text-sm leading-snug mt-2 line-clamp-2">{product.name}</span>
                </Link>
                <div className="mt-1.5">
                  <div className="text-gray-900 font-bold">{displayPrice({ ...product, priceNum })}</div>
                  {originalNum > priceNum && (
                    <div className="text-xs text-gray-400 line-through">{formatVND(originalNum)}</div>
                  )}
                </div>
                {variants.length > 1 && (
                  <select
                    value={col.variantId}
                    onChange={(e) => changeVariant(i, e.target.value)}
                    className="mt-2 w-full border border-gray-300 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-2 focus:ring-primary/30 bg-white"
                    aria-label={`Chọn loại cho ${product.name}`}
                  >
                    {variants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label} — {displayPrice({ ...product, priceNum: Number(v.priceNum) || 0 })}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => addColumnToCart(col)}
                  className={`mt-2 w-full font-bold py-2 rounded-lg text-sm transition-colors ${
                    addedSlug === product.slug ? 'bg-green-500 text-white' : 'bg-primary text-white hover:bg-primary-dark'
                  }`}
                >
                  {addedSlug === product.slug ? '✓ Đã thêm vào giỏ' : 'Thêm vào giỏ'}
                </button>
              </div>
            )
          })}
        </div>

        <div className="flex justify-center mt-3 mb-1">{diffCheckbox}</div>
        <div className="flex border-b border-gray-200">{specTabs}</div>

        {activeTab === 'highlight' ? (
          <>
            <div className="bg-primary text-white font-bold px-3 py-2.5 flex items-center gap-2 mt-3 rounded-t-lg">
              <span>✦</span> Thông số nổi bật
            </div>
            <div className="px-1">
              {visibleRows(highlightRows).map((row) => (
                <MobileSpecRow key={row.key} label={row.label} columns={columns} get={row.get} />
              ))}
            </div>
          </>
        ) : (
          <div className="mt-3">
            {detailGroups.map((group) => {
              const rows = visibleRows(group.rows)
              if (!rows.length) return null
              const open = openGroups[group.key]
              return (
                <div key={group.key} className="mb-3">
                  <button
                    type="button"
                    onClick={() => setOpenGroups((o) => ({ ...o, [group.key]: !o[group.key] }))}
                    className="w-full flex items-center justify-between bg-gray-100 px-3 py-3 font-bold text-gray-800 text-base rounded-t-lg"
                  >
                    {group.title}
                    <span className={`inline-block transition-transform ${open ? 'rotate-180' : ''}`}>⌄</span>
                  </button>
                  {open && (
                    <div className="px-1">
                      {rows.map((row) => (
                        <MobileSpecRow key={row.key} label={row.label} columns={columns} get={row.get} />
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Mobile compact sticky bar: prices + checkbox + tabs, shown once
          the product cards scroll under the navbar (FPT mobile).
          Mobile header is 64px (top bar hidden below lg), so top-16. */}
      {showSticky && (
        <div className="md:hidden fixed top-16 inset-x-0 z-40 bg-white shadow-md border-b border-gray-200">
          <div
            className="grid gap-2 px-3 pt-2"
            style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
          >
            {columns.map((col, i) => {
              const { product, variant } = col
              const priceNum = Number(variant?.priceNum) || Number(product?.priceNum) || 0
              const originalNum = Number(variant?.originalPriceNum) || Number(product?.originalPriceNum) || 0
              return (
                <div key={product.slug} className="flex items-start justify-between gap-1 min-w-0">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-gray-900 truncate">{displayPrice({ ...product, priceNum })}</div>
                    {originalNum > priceNum && (
                      <div className="text-[11px] text-gray-400 line-through truncate">{formatVND(originalNum)}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label={`Xóa ${product.name} khỏi so sánh`}
                    onClick={() => removeColumn(i)}
                    className="text-gray-400 hover:text-red-600 font-bold px-1 shrink-0"
                  >
                    ✕
                  </button>
                </div>
              )
            })}
          </div>
          <div className="flex justify-center py-1.5">{diffCheckbox}</div>
          <div className="flex border-t border-gray-100 px-3">{specTabs}</div>
        </div>
      )}

      {/* Desktop compact sticky bar: name + price + remove per column
          (+ the diff checkbox), shown once the table header scrolls
          under the navbar. Same showSticky state as the mobile bar.
          Desktop header is 92px on lg+ (top bar 28px + nav 64px), so
          the bar sits at lg:top-[92px]; below lg (md) it is top-16. */}
      {showSticky && (
        <div className="hidden md:block fixed top-16 lg:top-[92px] inset-x-0 z-40 bg-white shadow-md border-b border-gray-200">
          <div className="max-w-6xl mx-auto px-3 sm:px-4 py-2.5 flex items-center gap-3">
            <span className="hidden lg:block w-36 sm:w-44 shrink-0 text-gray-500 font-semibold text-sm">Sản phẩm</span>
            {columns.map((col, i) => {
              const { product, variant } = col
              const priceNum = Number(variant?.priceNum) || Number(product?.priceNum) || 0
              const originalNum = Number(variant?.originalPriceNum) || Number(product?.originalPriceNum) || 0
              return (
                <div key={product.slug} className="flex-1 min-w-0 flex items-start justify-between gap-1">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-gray-900 truncate" title={product.name}>{product.name}</div>
                    <div className="text-sm mt-0.5">
                      <span className="text-primary font-bold">{displayPrice({ ...product, priceNum })}</span>
                      {originalNum > priceNum && (
                        <span className="text-xs text-gray-400 line-through ml-1.5">{formatVND(originalNum)}</span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Xóa ${product.name} khỏi so sánh`}
                    onClick={() => removeColumn(i)}
                    className="text-gray-400 hover:text-red-600 font-bold px-1 shrink-0"
                  >
                    ✕
                  </button>
                </div>
              )
            })}
            <span className="shrink-0 hidden xl:block">{diffCheckbox}</span>
          </div>
        </div>
      )}

      {/* ---- Desktop table (unchanged) ---- */}
      <div className="hidden md:block overflow-x-auto rounded-xl border border-gray-200 compare-print-table">
        <table className="w-full min-w-[680px] border-collapse bg-white text-sm">
          <thead ref={tableHeadRef}>
            <tr className="align-top">
              <th className="sticky left-0 z-10 w-36 sm:w-44 text-left p-3 bg-gray-50 text-gray-500 font-semibold border-b border-gray-200">Sản phẩm</th>
              {columns.map((col, i) => {
                const { product, variant } = col
                const priceNum = Number(variant?.priceNum) || Number(product?.priceNum) || 0
                const originalNum = Number(variant?.originalPriceNum) || Number(product?.originalPriceNum) || 0
                const discount = discountPercent(priceNum, originalNum)
                const variants = Array.isArray(product.variants) ? product.variants : []
                return (
                  <th key={product.slug} className="p-3 text-left border-b border-l border-gray-200 min-w-[220px] align-top">
                    <div className="flex justify-end print:hidden">
                      <button
                        type="button"
                        aria-label={`Xóa ${product.name} khỏi so sánh`}
                        onClick={() => removeColumn(i)}
                        className="text-gray-400 hover:text-red-600 font-bold px-1"
                      >
                        ✕
                      </button>
                    </div>
                    <Link to={`/san-pham/${product.slug}`}>
                      <img src={cloudinaryOptimized(product.image, 800)} alt={product.name} className="w-full max-w-[180px] mx-auto aspect-square object-cover rounded-lg bg-gray-50" loading="lazy" />
                      <span className="block font-semibold text-gray-800 leading-snug mt-2 hover:text-primary line-clamp-2">{product.name}</span>
                    </Link>
                    <div className="hidden print:block text-sm text-gray-600 mt-1">Loại: {variant?.label || '—'}</div>
                    <div className="mt-2">
                      <span className="text-primary font-bold text-base">{displayPrice({ ...product, priceNum })}</span>
                      {discount > 0 && (
                        <span className="ml-2 text-xs">
                          <span className="text-gray-400 line-through mr-1">{formatVND(originalNum)}</span>
                          <span className="text-red-500 font-bold">-{discount}%</span>
                        </span>
                      )}
                    </div>
                    {variants.length > 1 && (
                      <select
                        value={col.variantId}
                        onChange={(e) => changeVariant(i, e.target.value)}
                        className="mt-2 w-full border border-gray-300 rounded-lg px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary/30 bg-white print:hidden"
                        aria-label={`Chọn loại cho ${product.name}`}
                      >
                        {variants.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.label} — {displayPrice({ ...product, priceNum: Number(v.priceNum) || 0 })}
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => addColumnToCart(col)}
                      className={`mt-2 w-full font-bold py-2 rounded-full text-sm transition-colors print:hidden ${
                        addedSlug === product.slug ? 'bg-green-500 text-white' : 'bg-primary text-white hover:bg-primary-dark'
                      }`}
                    >
                      {addedSlug === product.slug ? '✓ Đã thêm vào giỏ' : (<><UiIcon name="cart" className="mr-1.5 h-4 w-4" />Thêm vào giỏ</>)}
                    </button>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={columns.length + 1} className="bg-gray-50 font-bold text-gray-700 px-3 py-2 border-b border-gray-200">
                Thông số nổi bật
              </td>
            </tr>
            {visibleRows(highlightRows).map((row) => (
              <tr key={row.key} className="border-b border-gray-100">
                <td className="sticky left-0 z-10 bg-white p-3 text-gray-500 font-medium align-top border-r border-gray-200 shadow-[2px_0_4px_rgba(0,0,0,0.05)]">{row.label}</td>
                {columns.map((col) => {
                  const v = row.get(col)
                  return (
                    <td key={col.product.slug} className="p-3 border-l border-gray-100 align-top text-gray-800 whitespace-pre-line">
                      {v || <span className="text-gray-300">—</span>}
                    </td>
                  )
                })}
              </tr>
            ))}
            <tr>
              <td colSpan={columns.length + 1} className="bg-gray-50 font-bold text-gray-700 px-3 py-2 border-b border-gray-200">
                Thông tin chi tiết
              </td>
            </tr>
            {visibleRows(detailRows).map((row) => (
              <tr key={row.key} className="border-b border-gray-100">
                <td className="sticky left-0 z-10 bg-white p-3 text-gray-500 font-medium align-top border-r border-gray-200 shadow-[2px_0_4px_rgba(0,0,0,0.05)]">{row.label}</td>
                {columns.map((col) => {
                  const v = row.get(col)
                  return (
                    <td key={col.product.slug} className="p-3 border-l border-gray-100 align-top text-gray-800 whitespace-pre-line">
                      {v || <span className="text-gray-300">—</span>}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="hidden print:block text-xs text-gray-500 mt-4">
        Giá tham khảo ngày {today}. Vui lòng liên hệ Hotline 0938 777 888 để được tư vấn và báo giá chính xác.
      </p>
    </div>
  )
}
