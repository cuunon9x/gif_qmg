import { useState, useEffect, useMemo, Fragment } from "react";
import {
  API,
  AdminLogin,
  AdminLayout,
  ImagesUploader,
  VideosUploader,
  slugify,
  normalizeProductSlug,
  adminHeaders,
  adminFetch,
  useConfirm,
  checkApiHealth,
  AuditLine,
  fmtAuditTime,
} from "../components/AdminShared";
import { useSearchParams } from "react-router-dom";
import { displayPrice, formatVND } from "../lib/price";
import { SHARED_SPEC_FIELDS, VARIANT_SPEC_FIELDS, cleanSpecValues, getSpecFields } from "../lib/compareSpecs";
import { subOfProduct, subIntId, parentSlugOfProduct, categoryKeysOf } from "../lib/subcategory";

// Removed hardcoded PRODUCT_CATS — now uses dynamic subcategories from API

const EMPTY_PRODUCT = {
  id: null,
  slug: "",
  name: "",
  price: "",
  priceNum: 0,
  originalPriceNum: 0,
  rating: "",
  soldCount: 0,
  saleTotal: 0,
  saleClaimed: 0,
  category: "",      // brand subcategory INT id (number, 12/2026 migration)
  // or the old slug string / a parent-category slug (service products)
  subcat: "",         // HP-size group slug (e.g. "9000-btu")
  subcatLabel: "",    // HP-size group label (auto-filled from brand selection)
  featured: false,
  image: "",
  images: [],
  videos: [],
  badge: "",
  description: "",
  variants: "",
  variantSpecs: {},
  sharedSpecs: {},
  variantStructuredSpecs: {},
  tags: "", };

function toProductForm(p) {
  const imgs = Array.isArray(p.images) ? p.images.filter(Boolean) : []
  const merged = imgs.length ? imgs : (p.image ? [p.image] : [])
  const vids = Array.isArray(p.videos)
    ? p.videos.filter(Boolean)
    : (p.video ? [p.video].filter(Boolean) : [])
  return {
    ...p,
    variants: Array.isArray(p.variants)
      ? p.variants
          .map((v) => {
            const label = String(v?.label || "").trim();
            if (!label) return "";
            const priceNum = Number(v?.priceNum) || 0;
            const originalPriceNum = Number(v?.originalPriceNum) || 0;
            const saleTotal = Number(v?.saleTotal) || 0;
            const saleClaimed = Math.min(Number(v?.saleClaimed) || 0, saleTotal);

            // TẠM TẮT TỒN KHO (12/2026): không ghi cột tồn kho nữa (định dạng
            // cũ: tên | giá | TỒN KHO | giá gốc | tổng suất | đã lấy). Dữ liệu
            // tồn kho cũ trong Firestore không bị xóa ở đây, nhưng khi lưu
            // lại sản phẩm thì biến thể sẽ không còn giá trị tồn kho.
            const parts = [label];
            if (priceNum > 0) parts.push(String(priceNum));
            if (originalPriceNum > 0) {
              // keep slot for price if missing
              while (parts.length < 2) parts.push("");
              parts.push(String(originalPriceNum));
            }
            if (saleTotal > 0) {
              // keep slots for earlier columns if missing
              while (parts.length < 3) parts.push("");
              parts.push(String(saleTotal));
            }
            if (saleClaimed > 0) {
              while (parts.length < 4) parts.push("");
              parts.push(String(saleClaimed));
            }
            return parts.join(" | ").trimEnd();
          })
          .filter(Boolean)
          .join("\n")
      : "",
    variantSpecs: Array.isArray(p.variants)
      ? p.variants.reduce((acc, v) => {
          const label = String(v?.label || "").trim();
          const specs = String(v?.specs || "").trim();
          if (label && specs) acc[label] = specs;
          return acc;
        }, {})
      : {},
    // Structured specs for comparison (Mục 3.15 doc): shared fields live
    // on the product, capacity-dependent fields on each variant.
    sharedSpecs: cleanSpecValues(p.sharedSpecs, SHARED_SPEC_FIELDS),
    variantStructuredSpecs: Array.isArray(p.variants)
      ? p.variants.reduce((acc, v) => {
          const label = String(v?.label || "").trim();
          const cleaned = cleanSpecValues(v?.structuredSpecs, VARIANT_SPEC_FIELDS);
          if (label && Object.keys(cleaned).length) acc[label] = cleaned;
          return acc;
        }, {})
      : {},
    tags: Array.isArray(p.tags) ? p.tags.join(", ") : "",
    badge: p.badge ?? "",
    images: merged,
    image: merged[0] || "",
    videos: vids,
    subcat: p.subcat ?? "",
    subcatLabel: p.subcatLabel ?? "",
  };
}

function fromProductForm(f, subcategories) {
  const id = f.id || null;
  // Same rule as the backend (admin_qmg/index.js): keep a valid slug
  // exactly as-is; otherwise (re)generate it from the product name.
  const slug = normalizeProductSlug(f.slug, f.name, id);
  // Category (12/2026 migration): store the subcategory INT id (number).
  // The form's select value is the id as a string, or the old slug for a
  // pre-migration subcategory; a parent-category slug (service products)
  // stays a slug. Unresolvable values are left exactly as entered.
  let category = f.category;
  if (Array.isArray(subcategories) && category !== "" && category != null) {
    const sub = subcategories.find((s) => categoryKeysOf(s).has(String(category)));
    if (sub && subIntId(sub) != null) category = subIntId(sub);
  }
  const images = Array.isArray(f.images) ? f.images.filter(Boolean) : (f.image ? [f.image] : []);
  const videos = Array.isArray(f.videos)
    ? f.videos.filter(Boolean)
    : (f.video ? [f.video].filter(Boolean) : []);
  const numericPrice = Number(f.priceNum) || 0;
  const originalPriceNum = Number(f.originalPriceNum) || 0
  const ratingNum = Number(f.rating)
  const soldCount = Math.max(0, Math.floor(Number(f.soldCount) || 0))
  const saleTotal = Math.max(0, Math.floor(Number(f.saleTotal) || 0))
  const saleClaimed = Math.max(0, Math.min(Math.floor(Number(f.saleClaimed) || 0), saleTotal))
  const sharedSpecs = cleanSpecValues(f.sharedSpecs, SHARED_SPEC_FIELDS);
  // strip internal helper fields
  const { _parentSlug: _p, contents: _c, minOrder: _m, lead: _l, variantSpecs: _vs, sharedSpecs: _ss, variantStructuredSpecs: _vss, ...rest } = f;
  const variantLines = String(f.variants || '')
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
  const variants = variantLines.map((line) => {
    // TẠM TẮT TỒN KHO (12/2026): định dạng mới không còn cột tồn kho
    // (định dạng cũ: tên | giá | TỒN KHO | giá gốc | tổng suất | đã lấy).
    const [rawLabel, rawPriceNum, rawOriginalPriceNum, rawSaleTotal, rawSaleClaimed] = line.split("|").map((s) => String(s || "").trim());
    const label = rawLabel;
    const priceNum = Number(rawPriceNum) || 0;
    const originalPriceNum = Number(rawOriginalPriceNum) || 0;
    const saleTotal = Math.max(0, Math.floor(Number(rawSaleTotal) || 0));
    const saleClaimed = Math.max(0, Math.min(Math.floor(Number(rawSaleClaimed) || 0), saleTotal));
    const variant = {
      id: slugify(label),
      label,
      priceNum,
      price: priceNum > 0 ? formatVND(priceNum) : null,
    };
    if (originalPriceNum > 0) variant.originalPriceNum = originalPriceNum;
    if (saleTotal > 0) variant.saleTotal = saleTotal;
    if (saleClaimed > 0) variant.saleClaimed = saleClaimed;
    const specs = String((f.variantSpecs || {})[label] || "").trim();
    if (specs) variant.specs = specs;
    const structured = cleanSpecValues((f.variantStructuredSpecs || {})[label], VARIANT_SPEC_FIELDS);
    if (Object.keys(structured).length) variant.structuredSpecs = structured;
    return variant;
  })
  return {
    ...rest,
    id,
    slug,
    category,
    priceNum: numericPrice,
    price: f.price?.trim() ? f.price.trim() : (numericPrice > 0 ? formatVND(numericPrice) : "Liên hệ"),
    badge: f.badge?.trim() || null,
    originalPriceNum,
    rating: Number.isFinite(ratingNum) && ratingNum > 0 ? Math.min(ratingNum, 5) : null,
    soldCount,
    saleTotal,
    saleClaimed,
    ...(Object.keys(sharedSpecs).length ? { sharedSpecs } : {}),
    variants,
    tags: f.tags
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    images,
    image: images[0] || "",
    videos,
  };
}

/* ── Product list ── */
/* ── Product list — redesigned 12/2026 ──
   Screenshot layout, QMG blue: title + actions, status tabs (Tất cả /
   Đang bán / Đã ẩn — the deactivated flag), meta row, brand pills,
   table with checkbox + status toggle + sale slots + Hãng, numbered
   pagination. 'Nổi bật' column dropped (still editable in the form);
   Inventory shows sale slots because stock display is off. */
function Toggle({ on, onClick, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${on ? 'bg-primary' : 'bg-gray-300'}`}
    >
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${on ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  )
}

function pageList(totalPages, current) {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1)
  const keep = new Set([1, 2, totalPages - 1, totalPages, current - 1, current, current + 1])
  const sorted = [...keep].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b)
  const out = []
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) out.push('…')
    out.push(sorted[i])
  }
  return out
}

function ProductList({
  products,
  total,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  statusTab,
  statusCounts,
  onStatusTabChange,
  search,
  filterCat,
  categories,
  subcategories,
  loading,
  sortMode,
  sortModes,
  onSortChange,
  grouped,
  auditLoaded,
  onSearchChange,
  onFilterCatChange,
  onAdd,
  onEdit,
  onHide,
  onRestore,
  onBulkSetDeactivated,
  onExport,
}) {
  const [menuId, setMenuId] = useState(null)
  const [selected, setSelected] = useState(() => new Set())

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const safePage = Math.min(page, totalPages)
  const start = (safePage - 1) * pageSize
  const pageItems = products.slice(start, start + pageSize)
  const end = start + pageItems.length

  // Selection belongs to the current view — clear it when the view changes.
  useEffect(() => { setSelected(new Set()); setMenuId(null) }, [page, pageSize, search, filterCat, statusTab, sortMode])

  // Resolve display label: brand subcategory name preferred.
  // product.category is the subcategory int id (or the old slug) —
  // subOfProduct matches either form.
  function catLabel(p) {
    const sub = subOfProduct(subcategories, p)
    if (sub) return sub.label
    const parent = categories.find((c) => c.slug === p.category)
    return parent?.label ?? p.category ?? '—'
  }

  // Cheapest variant's sale: discount % and original price (for the
  // struck-through original in the price cell).
  function priceInfo(p) {
    let discount = 0
    let orig = 0
    for (const v of p?.variants || []) {
      const price = Number(v?.priceNum) || 0
      const o = Number(v?.originalPriceNum) || 0
      if (price > 0 && o > price) {
        discount = Math.max(discount, Math.round((1 - price / o) * 100))
        orig = orig === 0 ? o : Math.min(orig, o)
      }
    }
    return { discount, orig }
  }

  // Sale slots replace the Inventory column (stock display is off):
  // show the first variant that carries a sale, else '—'.
  function saleSlots(p) {
    for (const v of p?.variants || []) {
      const t = Number(v?.saleTotal) || 0
      if (t > 0) return `Đã lấy ${Number(v?.saleClaimed) || 0}/${t} suất`
    }
    return '—'
  }

  const groups = useMemo(() => {
    if (!grouped) return [['', pageItems]]
    const map = new Map()
    for (const p of pageItems) {
      const label = catLabel(p)
      if (!map.has(label)) map.set(label, [])
      map.get(label).push(p)
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], 'vi'))
  }, [pageItems, grouped])

  const allPageSelected = pageItems.length > 0 && pageItems.every((p) => selected.has(p.id))
  function toggleSelect(id) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  function toggleSelectPage() {
    setSelected((prev) => {
      const next = new Set(prev)
      if (allPageSelected) pageItems.forEach((p) => next.delete(p.id))
      else pageItems.forEach((p) => next.add(p.id))
      return next
    })
  }
  async function bulkSet(value) {
    const ids = [...selected]
    if (!ids.length) return
    const ok = await onBulkSetDeactivated(ids, value)
    if (ok) setSelected(new Set())
  }

  const parentCats = categories.filter((c) => !c.isService)
  const tabs = [
    { id: 'all', label: 'Tất cả', count: statusCounts.all },
    { id: 'active', label: 'Đang bán', count: statusCounts.active },
    { id: 'inactive', label: 'Đã ẩn', count: statusCounts.inactive },
  ]

  return (
    <div className="px-4 py-6 md:px-6">
      <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
        <h1 className="text-2xl font-bold text-gray-900">Sản phẩm</h1>
        <div className="flex items-center gap-2">
          <button onClick={onExport} className="px-4 py-2 rounded-lg border border-gray-300 bg-white text-sm font-semibold text-gray-700 hover:border-primary hover:text-primary transition-colors">
            ↓ Xuất Excel
          </button>
          <button onClick={onAdd} className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-bold hover:bg-primary-dark transition-colors">
            + Thêm sản phẩm
          </button>
        </div>
      </div>

      <div className="flex gap-1 bg-white border border-gray-200 rounded-lg p-1 w-fit mb-4">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => onStatusTabChange(t.id)}
            className={`px-4 py-2 rounded-md text-sm font-semibold transition-colors ${statusTab === t.id ? 'bg-primary text-white' : 'text-gray-600 hover:text-gray-900'}`}>
            {t.label} ({t.count})
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
        <p className="text-sm text-gray-500">
          {total} sản phẩm{total > 0 && ` • Hiển thị ${start + 1}–${end} / ${total}`}
        </p>
        <div className="flex items-center gap-2 flex-wrap">
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <span className="shrink-0">Hiển thị:</span>
            <select value={pageSize} onChange={(e) => onPageSizeChange(Number(e.target.value))} className="h-9 rounded-lg border border-gray-300 bg-white px-2 text-sm outline-none focus:ring-2 focus:ring-primary">
              {[10, 20, 50].map((n) => (<option key={n} value={n}>{n}</option>))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <span className="shrink-0">Sắp xếp:</span>
            <select value={sortMode} onChange={(e) => onSortChange(e.target.value)} className="h-9 rounded-lg border border-gray-300 bg-white px-2 text-sm outline-none focus:ring-2 focus:ring-primary">
              {sortModes.map((o) => (<option key={o.id} value={o.id}>{o.label}</option>))}
            </select>
          </label>
          <input value={search} onChange={(e) => onSearchChange(e.target.value)} placeholder="Tìm theo tên, slug, tag..." className="w-64 max-w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary" />
        </div>
      </div>

      <div className="flex gap-2 flex-wrap mb-4">
        {[{ slug: 'all', label: 'Tất cả' }, ...parentCats].map((c) => (
          <button key={c.slug} onClick={() => onFilterCatChange(c.slug)}
            className={`px-4 py-1.5 rounded-full text-sm font-semibold border transition-colors ${filterCat === c.slug ? 'bg-primary text-white border-primary' : 'border-gray-300 text-gray-600 hover:border-primary hover:text-primary'}`}>
            {c.icon ? `${c.icon} ` : ''}{c.label}
          </button>
        ))}
      </div>

      {selected.size > 0 && (
        <div className="flex items-center gap-3 bg-primary/10 border border-primary/20 rounded-xl px-4 py-2.5 mb-4 text-sm">
          <span className="font-semibold text-primary">Đã chọn {selected.size} sản phẩm</span>
          <button onClick={() => bulkSet(true)} className="px-3 py-1.5 rounded-lg bg-white border border-gray-300 font-semibold text-gray-700 hover:border-primary hover:text-primary transition-colors">Ẩn</button>
          <button onClick={() => bulkSet(false)} className="px-3 py-1.5 rounded-lg bg-white border border-gray-300 font-semibold text-gray-700 hover:border-primary hover:text-primary transition-colors">Hiện lại</button>
          <button onClick={() => setSelected(new Set())} className="text-gray-500 hover:text-gray-800 font-medium">Bỏ chọn</button>
        </div>
      )}

      {loading ? (
        <div className="text-center py-20 text-gray-400 bg-white rounded-2xl shadow-sm">
          <div className="text-3xl mb-3">⏳</div>
          <p>Đang tải... (đảm bảo server đang chạy: <code>npm run server</code>)</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[860px]">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-4 py-3 w-10"><input type="checkbox" checked={allPageSelected} onChange={toggleSelectPage} className="w-4 h-4 accent-primary align-middle" aria-label="Chọn trang này" /></th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Tên sản phẩm</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600 w-16">Ảnh</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Giá bán</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Trạng thái</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Suất sale</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Hãng</th>
                  <th className="w-12"></th>
                </tr>
              </thead>
              <tbody>
                {groups.map(([label, items]) => (
                  <Fragment key={label}>
                    {label !== '' && (<tr className="bg-gray-50"><td colSpan={8} className="px-4 py-2 font-bold text-gray-700 text-xs">{label} • {items.length} sản phẩm</td></tr>)}
                    {items.map((p, i) => {
                      const { discount, orig } = priceInfo(p)
                      const up = i >= items.length - 2
                      return (
                        <tr key={p.id} className={`border-b last:border-0 ${i % 2 ? 'bg-gray-50/50' : ''} ${p.deactivated ? 'opacity-60' : ''}`}>
                          <td className="px-4 py-3"><input type="checkbox" checked={selected.has(p.id)} onChange={() => toggleSelect(p.id)} className="w-4 h-4 accent-primary align-middle" aria-label={`Chọn ${p.name}`} /></td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-gray-800">
                              {p.name}{' '}
                              {p.deactivated && (<span className="text-xs bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full align-middle">Đã ẩn</span>)}
                            </div>
                            {p.badge && (<span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">{p.badge}</span>)}
                            <AuditLine item={p} auditLoaded={auditLoaded} />
                          </td>
                          <td className="px-4 py-3">
                            <img src={p.images?.[0] || p.image} alt="" className="w-12 h-12 object-cover rounded-lg bg-gray-100" onError={(e) => { e.target.src = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48'><rect fill='%23f3f4f6' width='48' height='48'/></svg>" }} />
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-primary text-xs">{displayPrice(p)}</div>
                            {discount > 0 && (
                              <div className="text-xs text-gray-400">
                                <span className="line-through">{formatVND(orig)}</span>{' '}
                                <span className="text-red-600 font-semibold">-{discount}%</span>
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <Toggle on={!p.deactivated} onClick={() => (p.deactivated ? onRestore(p.id) : onHide(p.id))} label={p.deactivated ? `Hiện lại ${p.name}` : `Ẩn ${p.name}`} />
                              <span className={`text-xs font-semibold ${p.deactivated ? 'text-gray-500' : 'text-primary'}`}>{p.deactivated ? 'Đã ẩn' : 'Đang bán'}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-gray-500 text-xs">{saleSlots(p)}</td>
                          <td className="px-4 py-3 text-gray-500 text-xs">{catLabel(p)}</td>
                          <td className="px-4 py-3 text-right">
                            <div className="relative inline-block">
                              <button onClick={() => setMenuId(menuId === p.id ? null : p.id)} className="px-2 py-1 rounded-lg text-gray-500 hover:bg-gray-100 text-lg leading-none" aria-label="Tác vụ">⋯</button>
                              {menuId === p.id && (
                                <>
                                  <div className="fixed inset-0 z-10" onClick={() => setMenuId(null)} />
                                  <div className={`absolute right-0 z-20 w-36 bg-white border border-gray-200 rounded-xl shadow-lg py-1 ${up ? 'bottom-full mb-1' : 'top-full mt-1'}`}>
                                    <button onClick={() => { setMenuId(null); onEdit(p) }} className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">Sửa</button>
                                    {p.deactivated ? (
                                      <button onClick={() => { setMenuId(null); onRestore(p.id) }} className="w-full text-left px-3 py-2 text-sm text-green-600 hover:bg-gray-50">Hiện lại</button>
                                    ) : (
                                      <button onClick={() => { setMenuId(null); onHide(p.id) }} className="w-full text-left px-3 py-2 text-sm text-red-500 hover:bg-gray-50">Ẩn</button>
                                    )}
                                  </div>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </Fragment>
                ))}
                {products.length === 0 && (
                  <tr><td colSpan={8} className="text-center py-12 text-gray-400">Không có sản phẩm</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3 bg-white">
            <p className="text-sm text-gray-500">Hiển thị {total === 0 ? 0 : start + 1}–{end} / {total} sản phẩm</p>
            <div className="flex items-center gap-1">
              <button disabled={safePage <= 1} onClick={() => onPageChange(safePage - 1)} className="px-3 py-1.5 rounded-lg border border-gray-300 text-sm font-semibold text-gray-600 hover:border-primary hover:text-primary disabled:opacity-40 disabled:hover:border-gray-300 disabled:hover:text-gray-600 transition-colors">‹ Trước</button>
              {pageList(totalPages, safePage).map((pg, idx) => pg === '…' ? (
                <span key={`gap-${idx}`} className="px-2 text-gray-400 text-sm">…</span>
              ) : (
                <button key={pg} onClick={() => onPageChange(pg)} className={`min-w-8 px-2 py-1.5 rounded-lg text-sm font-semibold transition-colors ${pg === safePage ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}>{pg}</button>
              ))}
              <button disabled={safePage >= totalPages} onClick={() => onPageChange(safePage + 1)} className="px-3 py-1.5 rounded-lg border border-gray-300 text-sm font-semibold text-gray-600 hover:border-primary hover:text-primary disabled:opacity-40 disabled:hover:border-gray-300 disabled:hover:text-gray-600 transition-colors">Sau ›</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ── Product form ── */
function ProductForm({ product, categories, subcategories, onSave, onCancel }) {
  const isNew = !product.id;
  // derive _parentSlug from existing brand when editing
  const initParent = () => {
    if (!product.category && product.category !== 0) return '';
    return parentSlugOfProduct(subcategories, product) ?? '';
  };
  const [form, setForm] = useState(
    isNew ? { ...EMPTY_PRODUCT, _parentSlug: '' } : { ...toProductForm(product), _parentSlug: initParent() },
  );
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [specVariant, setSpecVariant] = useState("");
  // Labels parsed from the variants textarea (first column of each line)
  const variantLabels = useMemo(() => {
    const labels = String(form.variants || "")
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((line) => line.split("|")[0].trim())
      .filter(Boolean);
    return [...new Set(labels)];
  }, [form.variants]);
  const specVariantLabel = variantLabels.includes(specVariant)
    ? specVariant
    : (variantLabels[0] || "");
  // Structured-spec fields depend on the product type (parent category):
  // only may-lanh has a field set so far; other categories show no
  // structured-spec section until their own set is defined.
  const specFields = getSpecFields(form._parentSlug);
  const inp =
    "w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary";
  const label = "block text-xs font-semibold text-gray-600 mb-1";

  // parent cats for first-level picker
  const parentCats = categories.filter((c) => !c.isService);
  // brands filtered by selected parent
  const brandOpts = form._parentSlug
    ? subcategories.filter(s => s.parentSlug === form._parentSlug)
    : subcategories;
  // service cat option
  const serviceCat = categories.find(c => c.isService);

  function set(k, v) {
    setForm((f) => ({ ...f, [k]: v }));
  }
  // Auto-fill the slug from the product name while staff type — but only
  // while the slug is still empty or still the auto-generated value for
  // the previous name, so a slug staff deliberately customised is never
  // overwritten. (The backend re-normalises on save regardless.)
  function setName(value) {
    setForm((f) => {
      const prevAuto = slugify(f.name);
      const slug =
        !String(f.slug || '').trim() || String(f.slug || '').trim() === prevAuto
          ? slugify(value)
          : f.slug;
      return { ...f, name: value, slug };
    });
  }
  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }
  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    const saved = await onSave(fromProductForm(form, subcategories));
    setSaving(false);
    if (saved) showToast("✅ Đã lưu!");
  }
  return (
    <div>
      {toast && (
        <div className="fixed top-5 right-5 bg-green-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl shadow-lg z-50">
          {toast}
        </div>
      )}
      <div className="px-6 pt-4">
        <button type="button" onClick={onCancel} className="text-sm text-primary font-semibold hover:underline">← Quay lại danh sách</button>
      </div>
      <form
        onSubmit={handleSubmit}
        className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-6"
      >
        <div className="lg:col-span-1 space-y-3">
          <label className={label}>Ảnh sản phẩm (nhiều ảnh)</label>
          <ImagesUploader
            value={form.images || []}
            onChange={(arr) => {
              set("images", arr);
              set("image", arr?.[0] || "");
            }}
          />

          <div className="pt-2" />
          <label className={label}>Video sản phẩm (nhiều video)</label>
          <VideosUploader
            value={form.videos || []}
            onChange={(arr) => {
              set("videos", arr);
            }}
          />
        </div>
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={label}>Tên sản phẩm *</label>
            <input
              required
              className={inp}
              value={form.name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className={label}>Giá hiển thị</label>
            <input
              className={inp}
              placeholder="690.000 ₫ hoặc Liên hệ"
              value={form.price}
              onChange={(e) => set("price", e.target.value)}
            />
          </div>
          <div>
            <label className={label}>Giá số (để sắp xếp)</label>
            <input
              type="number"
              className={inp}
              min={0}
              value={form.priceNum}
              onChange={(e) => set("priceNum", e.target.value)}
          />
        </div>
        <div className="border-t pt-3 mt-1">
          <p className="text-sm font-bold text-gray-700 mb-2">🔥 Khuyến mãi / Sale</p>
          <label className={label}>Giá gốc (để hiện giá gạch + % giảm)</label>
          <input
            type="number"
            className={inp}
            min={0}
            value={form.originalPriceNum || ''}
            onChange={(e) => set('originalPriceNum', e.target.value)}
            placeholder="6590000"
          />
          {Number(form.originalPriceNum) > Number(form.priceNum) && Number(form.priceNum) > 0 && (<p className="text-xs text-red-500 font-semibold mt-1">Giảm {Math.floor((1 - Number(form.priceNum) / Number(form.originalPriceNum)) * 100)}% so với giá gốc</p>)}
          <div className="grid grid-cols-2 gap-3 mt-2">
            <div><label className={label}>Đánh giá (0–5)</label><input type="number" className={inp} min={0} max={5} step={0.1} value={form.rating ?? ''} onChange={(e) => set('rating', e.target.value)} placeholder="4.9" /></div>
            <div><label className={label}>Đã bán</label><input type="number" className={inp} min={0} value={form.soldCount || ''} onChange={(e) => set('soldCount', e.target.value)} placeholder="8600" /></div>
          </div>
          <div className="grid grid-cols-2 gap-3 mt-2">
            <div><label className={label}>Tổng suất sale</label><input type="number" className={inp} min={0} value={form.saleTotal || ''} onChange={(e) => set('saleTotal', e.target.value)} placeholder="5" /></div>
            <div><label className={label}>Đã lấy (suất)</label><input type="number" className={inp} min={0} value={form.saleClaimed || ''} onChange={(e) => set('saleClaimed', e.target.value)} placeholder="5" /></div>
          </div>
          <p className="text-[11px] text-gray-400 mt-2">Để trống các ô này nếu sản phẩm không sale. "Suất" là số lượng trong đợt sale, ví dụ 5/5 Suất.</p>
        </div>
          <div>
            <label className={label}>Danh mục cha *</label>
            <select
              className={inp}
              value={form._parentSlug}
              onChange={(e) => {
                set('_parentSlug', e.target.value);
                set('category', '');
                set('subcatLabel', '');
              }}
            >
              <option value="">-- Chọn danh mục --</option>
              {parentCats.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.icon ? c.icon + ' ' : ''}{c.label}
                </option>
              ))}
              {serviceCat && (
                <option value={serviceCat.slug}>
                  {serviceCat.icon ? serviceCat.icon + ' ' : ''}{serviceCat.label}
                </option>
              )}
            </select>
          </div>
          <div>
            <label className={label}>Thương hiệu *</label>
            <select
              required
              className={inp}
              value={form.category}
              onChange={(e) => {
                const value = e.target.value;
                set('category', value);
                // Find the brand by int id or slug — the option value is
                // the int id (12/2026 migration) or the old slug.
                const sub = subcategories.find(s => categoryKeysOf(s).has(String(value)));
                if (sub) set('subcatLabel', sub.label);
                // if parent not set yet, infer it
                if (!form._parentSlug && sub?.parentSlug) set('_parentSlug', sub.parentSlug);
              }}
            >
              <option value="">-- Chọn thương hiệu --</option>
              {brandOpts.map((s) => (
                <option key={s.id != null ? String(s.id) : s.slug} value={s.id != null ? String(s.id) : s.slug}>{s.label}</option>
              ))}
              {/* allow dich-vu products too */}
              {serviceCat && form._parentSlug === serviceCat.slug && (
                <option value={serviceCat.slug}>{serviceCat.label}</option>
              )}
            </select>
          </div>
          <div>
            <label className={label}>Badge nhãn</label>
            <input
              className={inp}
              placeholder="Bán chạy / Mới / Inverter..."
              value={form.badge}
              onChange={(e) => set("badge", e.target.value)}
            />
          </div>
          <div>
            <label className={label}>Nhóm HP / loại (slug)</label>
            <input
              className={inp}
              placeholder="9000-btu / 12000-btu..."
              value={form.subcat}
              onChange={(e) => set("subcat", e.target.value)}
            />
          </div>
          <div>
            <label className={label}>Nhãn nhóm HP</label>
            <input
              className={inp}
              placeholder="9.000 BTU / 12.000 BTU..."
              value={form.subcatLabel}
              onChange={(e) => set("subcatLabel", e.target.value)}
            />
          </div>
          <div>
            <label className={label}>Slug URL (tự tạo từ tên — có thể sửa)</label>
            <input
              className={inp}
              placeholder="may-lanh-lg-inverter-1-5hp-iec-12g1"
              value={form.slug}
              onChange={(e) => set("slug", e.target.value)}
            />
            <p className="text-[11px] text-gray-400 mt-1">Tự điền theo tên sản phẩm; chỉ dùng chữ thường, số và dấu gạch ngang — không khoảng trắng, dấu gạch chéo hay dấu tiếng Việt.</p>
          </div>
          <div className="flex items-center gap-2 pt-5">
            <input
              type="checkbox"
              id="featured"
              checked={form.featured}
              onChange={(e) => set("featured", e.target.checked)}
              className="w-4 h-4 accent-primary"
            />
            <label
              htmlFor="featured"
              className="text-sm font-semibold text-gray-700 cursor-pointer"
            >
              ⭐ Sản phẩm nổi bật
            </label>
          </div>
          <div className="sm:col-span-2">
            <label className={label}>Mô tả ngắn</label>
            <textarea
              rows={3}
              className={inp}
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
            />
            <p className="text-[11px] text-gray-400 mt-1">Mỗi thông số một dòng, bắt đầu bằng "- ". Dòng đầu tiên không có "- " sẽ hiển thị làm tiêu đề (ví dụ: Thông tin kỹ thuật nổi bật).</p>
          </div>
          <div className="sm:col-span-2">
            <label className={label}>Biến thể / Giá. Mỗi dòng một loại.</label>
            <textarea
              rows={4}
              className={inp}
              placeholder={"1 HP | 7900000\n1.5 HP | 9500000\n2 HP | 12500000\n..."}
              value={form.variants}
              onChange={(e) => set("variants", e.target.value)}
            />
            <p className="text-[11px] text-gray-400 mt-1">Mỗi dòng: tên | giá | giá gốc | tổng suất sale | đã lấy. Ví dụ: 1 HP | 7900000 | 8900000 | 5 | 2. Các cột sale cuối có thể bỏ trống; nếu biến thể không có sale riêng thì dùng sale chung của sản phẩm (mục Khuyến mãi / Sale). Giá 0 hoặc để trống (mọi biến thể) = web hiển thị "Liên hệ báo giá" và không khai giá với Google. Nhập giá thật để Google hiện giá trên kết quả tìm kiếm.</p>
          </div>
          {specFields.shared.length > 0 && (
          <div className="sm:col-span-2">
            <label className={label}>Thông số chung (dùng cho so sánh)</label>
            <div className="grid grid-cols-2 gap-3">
              {specFields.shared.map((f) => (
                <div key={f.key}>
                  <label className="block text-[11px] font-semibold text-gray-500 mb-1">{f.label}</label>
                  <input
                    className={inp}
                    placeholder={f.placeholder}
                    value={(form.sharedSpecs || {})[f.key] || ""}
                    onChange={(e) => set("sharedSpecs", { ...(form.sharedSpecs || {}), [f.key]: e.target.value })}
                  />
                </div>
              ))}
            </div>
            <p className="text-[11px] text-gray-400 mt-1">Thông số chung cho mọi loại của sản phẩm này (cùng gas, cùng bảo hành...). Để trống ô nào chưa có số liệu — bảng so sánh sẽ để trống ô đó. Nhập số thật từ catalogue / tem máy, không ước lượng.</p>
          </div>
          )}
          <div className="sm:col-span-2">
            <label className={label}>Thông số kỹ thuật theo loại (tùy chọn)</label>
            {variantLabels.length === 0 ? (
              <p className="text-xs text-gray-400">Nhập biến thể ở trên trước, rồi chọn từng loại để nhập thông số riêng.</p>
            ) : (
              <>
                <div className="flex flex-wrap gap-2 mb-2">
                  {variantLabels.map((lb) => (
                    <button
                      key={lb}
                      type="button"
                      onClick={() => setSpecVariant(lb)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${lb === specVariantLabel ? "bg-primary text-white border-primary" : "bg-white text-gray-700 border-gray-200 hover:border-primary"}`}
                    >
                      {lb}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={6}
                  className={inp}
                  placeholder={"Thông tin kỹ thuật nổi bật\n- Công suất làm lạnh: 9.040 BTU\n- Diện tích phòng: dưới 15 m²\n..."}
                  value={(form.variantSpecs || {})[specVariantLabel] || ""}
                  onChange={(e) => set("variantSpecs", { ...(form.variantSpecs || {}), [specVariantLabel]: e.target.value })}
                />
                <p className="text-[11px] text-gray-400 mt-1">Thông số riêng của loại {specVariantLabel || "…"} — cùng định dạng như mô tả: mỗi thông số một dòng, bắt đầu bằng "- ". Khi khách chọn loại này trên trang chi tiết, web hiện đúng thông số này thay cho mô tả chung. Để trống thì loại đó vẫn hiển thị mô tả chung của sản phẩm.</p>
                {specFields.variant.length > 0 && (
                <>
                <p className="text-xs font-semibold text-gray-600 mt-3 mb-2">Thông số có cấu trúc của loại {specVariantLabel || "…"} (dùng cho bảng so sánh)</p>
                <div className="grid grid-cols-2 gap-3">
                  {specFields.variant.map((f) => (
                    <div key={f.key}>
                      <label className="block text-[11px] font-semibold text-gray-500 mb-1">{f.label}</label>
                      <input
                        className={inp}
                        placeholder={f.placeholder}
                        value={((form.variantStructuredSpecs || {})[specVariantLabel] || {})[f.key] || ""}
                        onChange={(e) => set("variantStructuredSpecs", { ...(form.variantStructuredSpecs || {}), [specVariantLabel]: { ...((form.variantStructuredSpecs || {})[specVariantLabel] || {}), [f.key]: e.target.value } })}
                      />
                    </div>
                  ))}
                </div>
                </>
                )}
              </>
            )}
          </div>
          <div className="sm:col-span-2">
            <label className={label}>Tags (phân cách bằng dấu phẩy)</label>
            <input
              className={inp}
              placeholder="sang trọng, VIP..."
              value={form.tags}
              onChange={(e) => set("tags", e.target.value)}
            />
          </div>
          <div className="sm:col-span-2 flex gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="bg-primary text-white font-bold px-8 py-2.5 rounded-lg hover:bg-primary-dark transition-colors disabled:opacity-50"
            >
              {saving ? "Đang lưu..." : "💾 Lưu Sản Phẩm"}
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="border border-gray-300 text-gray-600 font-semibold px-6 py-2.5 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Hủy
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

/* ── Main ── */
export default function AdminProductsPage() {
  const [authed, setAuthed] = useState(
    sessionStorage.getItem("qmg_admin") === "1",
  );
  const [askConfirm, confirmDialog] = useConfirm();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [editing, setEditing] = useState(null);
  // Detail view always opens at the top (12/2026): list <-> form is a
  // state change on the same route, so the router's ScrollToTop does not
  // run and the form would open at the list's scroll position.
  useEffect(() => {
    if (editing !== null) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [editing]);
  const [loading, setLoading] = useState(false);
  // The topbar search lands here as ?search=... (AdminLayout); the
  // effect below also picks it up when already on this page.
  const [params] = useSearchParams();
  const [searchInput, setSearchInput] = useState(params.get("search") || "");
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("all");
  const [statusTab, setStatusTab] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortMode, setSortMode] = useState("newest");
  // null = not loaded yet, true = audit endpoint (tracking available),
  // false = public fallback (session expired, no tracking).
  const [auditLoaded, setAuditLoaded] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    const s = params.get("search") || "";
    if (s) setSearchInput(s);
  }, [params]);

  useEffect(() => {
    if (authed) {
      loadCategories();
    }
  }, [authed]);

  useEffect(() => {
    if (authed) loadProducts();
  }, [authed]);

  async function loadProducts() {
    setLoading(true);
    try {
      await checkApiHealth();
      const all = await fetchAllProductsRaw();
      setProducts(Array.isArray(all) ? all : []);
    } catch {
      alert(
        "❌ Không kết nối được API production.\n\nKiểm tra VITE_API_URL và trạng thái backend.",
      );
    }
    setLoading(false);
  }

  async function fetchAllProductsRaw() {
    // Prefer the audit endpoint (products WITH created/updated IP + time);
    // fall back to the public list when the admin session expired, so the
    // list still loads (just without tracking info).
    let res = await adminFetch(`${API}/api/admin/audit/products`, {
      headers: adminHeaders(),
    });
    if (res.status === 401) {
      setAuditLoaded(false);
      res = await adminFetch(`${API}/api/products`, {
        headers: adminHeaders(),
      });
    } else {
      setAuditLoaded(true);
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return Array.isArray(data) ? data : (Array.isArray(data.items) ? data.items : []);
  }

  async function loadCategories() {
    try {
      const [catRes, subRes] = await Promise.all([
        adminFetch(`${API}/api/categories`, { headers: adminHeaders() }),
        adminFetch(`${API}/api/subcategories`, { headers: adminHeaders() }),
      ]);
      if (catRes.ok) setCategories(await catRes.json());
      if (subRes.ok) setSubcategories(await subRes.json());
    } catch {
      /* silent */
    }
  }

  // Client-side filter: fixes parent-category tabs (product.category is
  // the brand subcategory int id, so match via the brand's parentSlug)
  // and makes search stronger (diacritic-insensitive, matches
  // brand/parent labels and price digits)
  const filtered = useMemo(() => {
    const norm = (s) =>
      String(s ?? "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    const q = norm(search.trim());
    const qDigits = q.replace(/\D/g, "");
    return products.filter((p) => {
      if (statusTab === "active" && p.deactivated) return false;
      if (statusTab === "inactive" && !p.deactivated) return false;
      if (filterCat !== "all") {
        if (parentSlugOfProduct(subcategories, p) !== filterCat && p.category !== filterCat) return false;
      }
      if (!q) return true;
      const brand = subOfProduct(subcategories, p);
      const parent = categories.find(
        (c) => c.slug === (brand?.parentSlug || p.category),
      );
      const haystack = norm(
        [
          p.name,
          p.slug,
          p.badge,
          p.subcatLabel,
          p.subcat,
          Array.isArray(p.tags) ? p.tags.join(" ") : p.tags,
          brand?.label,
          parent?.label,
        ]
          .filter(Boolean)
          .join(" "),
      );
      if (haystack.includes(q)) return true;
      if (qDigits && String(Number(p.priceNum) || "").includes(qDigits))
        return true;
      return false;
    });
  }, [products, search, filterCat, statusTab, categories, subcategories]);

  // Sort modes (12/2026): "Mới nhất" is the default — the admin adds
  // products constantly and wants the newest on top. createdAt is null for
  // products created before tracking shipped (no reliable source); they
  // count as epoch 0, i.e. oldest, with id order (sequential = roughly
  // creation order) as the tie-break. "Theo hãng" restores the previous
  // brand-grouped view.
  const SORT_MODES = [
    { id: "newest", label: "Mới nhất" },
    { id: "oldest", label: "Cũ nhất" },
    { id: "name", label: "Tên A–Z" },
    { id: "brand", label: "Theo hãng" },
  ];
  const sorted = useMemo(() => {
    const tsOf = (p) => {
      const t = Date.parse(p?.createdAt || "");
      return Number.isFinite(t) ? t : 0;
    };
    const arr = [...filtered];
    if (sortMode === "newest")
      arr.sort(
        (a, b) => tsOf(b) - tsOf(a) || (Number(b.id) || 0) - (Number(a.id) || 0),
      );
    else if (sortMode === "oldest")
      arr.sort(
        (a, b) => tsOf(a) - tsOf(b) || (Number(a.id) || 0) - (Number(b.id) || 0),
      );
    else if (sortMode === "name")
      arr.sort((a, b) =>
        String(a.name || "").localeCompare(String(b.name || ""), "vi"),
      );
    return arr;
  }, [filtered, sortMode]);

  // Counts for the status tabs (from the full list, before the tab filter).
  const statusCounts = useMemo(() => ({
    all: products.length,
    active: products.filter((p) => !p.deactivated).length,
    inactive: products.filter((p) => p.deactivated).length,
  }), [products]);

  async function handleSave(product) {
    if (
      !(await askConfirm({
        title: "Lưu thay đổi?",
        message: `Lưu sản phẩm "${product.name}" lên website.`,
        confirmLabel: "Lưu",
      }))
    )
      return false;
    let fullList = [];
    try {
      fullList = await fetchAllProductsRaw();
    } catch {
      alert("Không tải được danh sách sản phẩm hiện tại để lưu.");
      return false;
    }
    const normalized = product.id
      ? product
      : {
          ...product,
          id: Math.max(0, ...fullList.map((p) => Number(p.id) || 0)) + 1,
        };
    const updated =
      normalized.id && fullList.some((p) => p.id === normalized.id)
        ? fullList.map((p) => (p.id === normalized.id ? normalized : p))
        : [...fullList, normalized];
    const res = await adminFetch(`${API}/api/products`, {
      method: "PUT",
      headers: adminHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(updated),
    });
    if (res.ok) {
      await loadProducts();
      setEditing(null);
      return true;
    }
    alert("Lưu thất bại – kiểm tra server");
    return false;
  }

  // Soft delete (12/2026): "deleting" a product only sets deactivated=true
  // — it stays in Firestore and in this list (dimmed, restorable) and is
  // hidden from the shop. The backend PUT is an upsert, so nothing is ever
  // hard-deleted anymore.
  async function setDeactivated(id, value) {
    let fullList = [];
    try {
      fullList = await fetchAllProductsRaw();
    } catch {
      alert("Không tải được danh sách sản phẩm hiện tại.");
      return false;
    }
    const updated = fullList.map((pr) =>
      pr.id === id ? { ...pr, deactivated: value } : pr,
    );
    const res = await adminFetch(`${API}/api/products`, {
      method: "PUT",
      headers: adminHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(updated),
    });
    if (res.ok) {
      await loadProducts();
      return true;
    }
    return false;
  }

  // Hide is instant now (12/2026): the toggle is reversible, so the
  // old confirm dialog is gone — the row visibly dims + the badge flips.
  async function handleHide(id) {
    if (!(await setDeactivated(id, true))) alert("Ẩn thất bại – kiểm tra server");
  }

  // Bulk hide/show: one PUT for the whole selection (not one per item).
  async function handleBulkSetDeactivated(ids, value) {
    if (!ids.length) return false;
    let fullList = [];
    try {
      fullList = await fetchAllProductsRaw();
    } catch {
      alert("Không tải được danh sách sản phẩm hiện tại.");
      return false;
    }
    const idSet = new Set(ids);
    const updated = fullList.map((pr) =>
      idSet.has(pr.id) ? { ...pr, deactivated: value } : pr,
    );
    const res = await adminFetch(`${API}/api/products`, {
      method: "PUT",
      headers: adminHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(updated),
    });
    if (res.ok) {
      await loadProducts();
      return true;
    }
    alert(value ? "Ẩn thất bại – kiểm tra server" : "Hiện lại thất bại – kiểm tra server");
    return false;
  }

  // Export (12/2026): the filtered list as a real .xlsx via SheetJS
  // (same dynamic-import pattern as the compare export).
  function brandLabel(p) {
    const sub = subOfProduct(subcategories, p);
    if (sub) return sub.label;
    const parent = categories.find((c) => c.slug === p.category);
    return parent?.label ?? p.category ?? "";
  }
  function minPriceNum(p) {
    const nums = (p?.variants || []).map((v) => Number(v?.priceNum) || 0).filter(Boolean);
    if (nums.length) return Math.min(...nums);
    return Number(p?.priceNum) || 0;
  }
  function minOrigNum(p) {
    const nums = (p?.variants || []).map((v) => Number(v?.originalPriceNum) || 0).filter(Boolean);
    if (nums.length) return Math.min(...nums);
    return Number(p?.originalPriceNum) || 0;
  }
  async function exportProducts() {
    if (!filtered.length) return alert("Không có sản phẩm để xuất.");
    const XLSX = await import("xlsx");
    const today = new Date().toISOString().slice(0, 10);
    const aoa = [
      ["DANH SÁCH SẢN PHẨM"],
      ["Quang Minh Group HVAC — dienmayqmg.com — Hotline: 0938 777 888"],
      [`Ngày xuất: ${today}`],
      [],
      ["ID", "Tên sản phẩm", "Slug", "Hãng", "Giá thấp nhất", "Giá gốc", "Biến thể", "Trạng thái", "Tạo lúc", "Sửa lúc", "IP tạo", "IP sửa"],
      ...filtered.map((p) => [
        p.id,
        p.name,
        p.slug || "",
        brandLabel(p),
        minPriceNum(p) ? formatVND(minPriceNum(p)) : "",
        minOrigNum(p) ? formatVND(minOrigNum(p)) : "",
        (p?.variants || []).map((v) => v?.label).filter(Boolean).join(", "),
        p.deactivated ? "Đã ẩn" : "Đang bán",
        p.createdAt ? fmtAuditTime(p.createdAt) : "",
        p.updatedAt ? fmtAuditTime(p.updatedAt) : "",
        p.createdByIp || "",
        p.updatedByIp || "",
      ]),
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [{ wch: 6 }, { wch: 46 }, { wch: 34 }, { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 24 }, { wch: 10 }, { wch: 18 }, { wch: 18 }, { wch: 14 }, { wch: 14 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sản phẩm");
    XLSX.writeFile(wb, `QMG-San-pham-${today.replaceAll("-", "")}.xlsx`);
  }

  async function handleRestore(id) {
    if (!(await setDeactivated(id, false))) alert("Hiện lại thất bại – kiểm tra server");
  }

  function handleAuth() {
    sessionStorage.setItem("qmg_admin", "1");
    setAuthed(true);
  }

  if (!authed) return <AdminLogin onAuth={handleAuth} />;

  if (editing !== null)
    return (
      <AdminLayout>
        {confirmDialog}
        <ProductForm
        product={editing}
        categories={categories}
        subcategories={subcategories}
        onSave={handleSave}
        onCancel={() => setEditing(null)}
      />
      </AdminLayout>
    );

  return (
    <AdminLayout>
      {confirmDialog}
      <ProductList
        products={sorted}
        total={filtered.length}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(n) => { setPageSize(n); setPage(1); }}
        statusTab={statusTab}
        statusCounts={statusCounts}
        onStatusTabChange={(t) => { setStatusTab(t); setPage(1); }}
        sortMode={sortMode}
        sortModes={SORT_MODES}
        onSortChange={(v) => { setSortMode(v); setPage(1); }}
        grouped={sortMode === "brand"}
        auditLoaded={auditLoaded}
        search={searchInput}
        filterCat={filterCat}
        categories={categories}
        subcategories={subcategories}
        loading={loading}
        onSearchChange={setSearchInput}
        onFilterCatChange={(v) => { setFilterCat(v); setPage(1); }}
        onAdd={() => setEditing({ ...EMPTY_PRODUCT })}
        onEdit={(p) => setEditing({ ...p })}
        onHide={handleHide}
        onRestore={handleRestore}
        onBulkSetDeactivated={handleBulkSetDeactivated}
        onExport={exportProducts}
      />
    </AdminLayout>
  );
}
