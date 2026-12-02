import { useEffect, useMemo, useState } from 'react'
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
import { displayPrice, discountPercent, formatSoldCount, formatVND } from '../lib/price'

// Compare page (FPT Shop style): /so-sanh?sp=slug:variantId-vs-slug:variantId
// Products are COLUMNS, attributes are ROWS. The URL is the source of
// truth — a shared link rebuilds the same table (and the tray).
// Each column compares one VARIANT (capacity): the header has a variant
// selector, so "1HP Panasonic vs 1.5HP Daikin" works. Empty cells show
// "—" (no data entered yet — never invented).
// Max 3 products, min 2 (enforced by the tray); same parent category
// only — a column from another category is dropped.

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

export default function ComparePage() {
  const { products, subcategories, loading } = useCatalog()
  const { items: trayItems, setItems } = useCompare()
  const { add, buildCartKey } = useCart()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const sp = searchParams.get('sp') || ''
  const [diffOnly, setDiffOnly] = useState(false)
  const [addedSlug, setAddedSlug] = useState('')

  const bySlug = useMemo(() => new Map((products || []).map((p) => [p.slug, p])), [products])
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

  // Row definitions: label + value getter per column. Shared fields
  // come from the product, variant fields from the selected variant.
  const highlightRows = [
    { key: 'capacity', label: 'Công suất', get: capacityText },
    { key: 'inverterTech', label: fieldLabel(SHARED_SPEC_FIELDS, 'inverterTech'), get: (c) => specOf(c, 'inverterTech', 'shared') },
    { key: 'type', label: fieldLabel(SHARED_SPEC_FIELDS, 'type'), get: (c) => specOf(c, 'type', 'shared') },
    { key: 'roomArea', label: fieldLabel(VARIANT_SPEC_FIELDS, 'roomArea'), get: (c) => specOf(c, 'roomArea', 'variant') },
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

  const visibleRows = (rows) => {
    if (!diffOnly) return rows
    return rows.filter((row) => {
      const values = columns.map((col) => row.get(col))
      return new Set(values).size > 1
    })
  }

  if (!columns.length) {
    if (loading && !products.length) {
      return <div className="max-w-6xl mx-auto px-4 pt-28 pb-16 text-center text-gray-500">Đang tải sản phẩm…</div>
    }
    return (
      <div className="max-w-6xl mx-auto px-4 pt-28 pb-16 text-center">
        <h1 className="text-2xl font-bold text-gray-800 mb-3">So sánh sản phẩm</h1>
        <p className="text-gray-500 mb-6">Chưa có sản phẩm nào để so sánh. Chọn tối thiểu 2 sản phẩm cùng loại (tối đa 3) để xem bảng so sánh.</p>
        {trayItems.length >= COMPARE_MIN && (
          <Link
            to={compareUrl(trayItems)}
            className="inline-block bg-red-600 text-white font-bold px-6 py-3 rounded-full hover:bg-red-700 mr-3"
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
    <div className="max-w-6xl mx-auto px-3 sm:px-4 pt-24 pb-6">
      <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-800">So sánh sản phẩm ({columns.length})</h1>
        <div className="flex items-center gap-4">
          <Link to="/may-lanh" className="text-sm font-semibold text-primary hover:underline whitespace-nowrap">＋ Thêm sản phẩm</Link>
          <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer select-none">
            <input type="checkbox" checked={diffOnly} onChange={(e) => setDiffOnly(e.target.checked)} className="w-4 h-4 accent-primary" />
            Chỉ xem điểm khác biệt
          </label>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table className="w-full min-w-[680px] border-collapse bg-white text-sm">
          <thead>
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
                    <div className="flex justify-end">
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
                      <img src={product.image} alt={product.name} className="w-full max-w-[180px] mx-auto aspect-square object-cover rounded-lg bg-gray-50" />
                      <span className="block font-semibold text-gray-800 leading-snug mt-2 hover:text-primary line-clamp-2">{product.name}</span>
                    </Link>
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
                        className="mt-2 w-full border border-gray-300 rounded-lg px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary/30 bg-white"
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
                      className={`mt-2 w-full font-bold py-2 rounded-full text-sm transition-colors ${
                        addedSlug === product.slug ? 'bg-green-500 text-white' : 'bg-primary text-white hover:bg-primary-dark'
                      }`}
                    >
                      {addedSlug === product.slug ? '✓ Đã thêm vào giỏ' : '🛒 Thêm vào giỏ'}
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
                    <td key={col.product.slug} className="p-3 border-l border-gray-100 align-top text-gray-800">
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
                    <td key={col.product.slug} className="p-3 border-l border-gray-100 align-top text-gray-800">
                      {v || <span className="text-gray-300">—</span>}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-gray-400 mt-4 leading-relaxed">
        Ô trống (—) là thông số chưa nhập — xem lại trong /admin/products. Thông số lấy từ catalogue / tem máy, không ước lượng.
        Link trang này chia sẻ được: người nhận mở link sẽ thấy đúng bảng so sánh.
      </p>
    </div>
  )
}
