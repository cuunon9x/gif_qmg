import { useState, useEffect, useMemo, Fragment } from "react";
import {
  API,
  AdminLogin,
  AdminNav,
  ImagesUploader,
  VideosUploader,
  slugify,
  adminHeaders,
  adminFetch,
  useConfirm,
  checkApiHealth,
} from "../components/AdminShared";
import { displayPrice, formatVND } from "../lib/price";
import { SHARED_SPEC_FIELDS, VARIANT_SPEC_FIELDS, cleanSpecValues, getSpecFields } from "../lib/compareSpecs";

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
  category: "",      // brand subcategory slug (e.g. "daikin")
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

function fromProductForm(f) {
  const id = f.id || null;
  const slug = f.slug.trim() || slugify(f.name);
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
// "03/12/2026 10:19" — local time, 24h. Null for missing/invalid input.
function fmtAuditTime(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function ProductList({
  products,
  total,
visibleCount,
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
  onLoadMore,
  onShowLess,
  onAdd,
  onEdit,
  onDelete,
}) {
  // Filter tabs: parent categories only (6 tabs max)
  const parentCats = categories.filter((c) => !c.isService);
  const totalItems = total;
  const shownCount = Math.min(visibleCount, products.length);

  // Resolve display label: brand subcategory name preferred
  function catLabel(p) {
    const sub = subcategories.find((s) => s.slug === p.category);
    if (sub) return sub.label;
    const parent = categories.find((c) => c.slug === p.category);
    return parent?.label ?? p.category ?? '—';
  }

  const groups = useMemo(() => {
    const list = products.slice(0, shownCount);
    if (!grouped) return [["", list]];
    const map = new Map();
    for (const p of list) {
      const label = catLabel(p);
      if (!map.has(label)) map.set(label, []);
      map.get(label).push(p);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], "vi"));
  }, [products, shownCount, grouped]);

  return (
    <div className="max-w-6xl mx-auto p-6 mt-3">
      <div className="flex items-center justify-between mb-5 mt-3 flex-wrap gap-3">
        <div className="flex gap-2 flex-wrap">
          {[{ slug: "all", label: "Tất cả" }, ...parentCats].map((c) => (
            <button
              key={c.slug}
              onClick={() => onFilterCatChange(c.slug)}
              className={`px-4 py-1.5 rounded-full text-sm font-semibold border transition-colors ${filterCat === c.slug ? "bg-primary text-white border-primary" : "border-gray-300 text-gray-600 hover:border-primary hover:text-primary"}`}
            >
              {c.icon ? `${c.icon} ` : ""}
              {c.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm theo tên, slug, tag..."
            className="w-64 max-w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
          />
          <button
            onClick={onAdd}
            className="bg-primary text-white font-bold px-5 py-2 rounded-lg hover:bg-primary-dark transition-colors text-sm"
          >
            + Thêm Sản Phẩm
          </button>
        </div>
      </div>
      {loading ? (
        <div className="text-center py-20 text-gray-400">
          <div className="text-3xl mb-3">⏳</div>
          <p>
            Đang tải... (đảm bảo server đang chạy: <code>npm run server</code>)
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3 bg-gray-50/70">
            <p className="text-sm text-gray-500">
              {totalItems} sản phẩm • Hiển thị {shownCount}/{totalItems}
            </p>
            <label className="flex items-center gap-2 text-sm text-gray-600">
              <span className="shrink-0">Sắp xếp:</span>
              <select
                value={sortMode}
                onChange={(e) => onSortChange(e.target.value)}
                className="h-9 rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-primary"
              >
                {sortModes.map((o) => (
                  <option key={o.id} value={o.id}>{o.label}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="overflow-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 w-16">
                  Ảnh
                </th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600">
                  Tên sản phẩm
                </th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600">
                  Danh mục
                </th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600">
                  Giá
                </th>
                <th className="text-center px-4 py-3 font-semibold text-gray-600">
                  Nổi bật
                </th>
                <th className="w-28"></th>
              </tr>
            </thead>
            <tbody>
              {groups.map(([label, items]) => (
                <Fragment key={label}>
                  {label !== "" && (<tr className="bg-gray-50"><td colSpan={6} className="px-4 py-2 font-bold text-gray-700 text-xs">{label} • {items.length} sản phẩm</td></tr>)}
                  {items.map((p, i) => (
                <tr
                  key={p.id}
                  className={`border-b last:border-0 ${i % 2 ? "bg-gray-50/50" : ""}`}
                >
                  <td className="px-4 py-3">
                    <img
                      src={p.images?.[0] || p.image}
                      alt=""
                      className="w-12 h-12 object-cover rounded-lg bg-gray-100"
                      onError={(e) => {
                        e.target.src =
                          "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48'><rect fill='%23f3f4f6' width='48' height='48'/></svg>";
                      }}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-gray-800">{p.name}</div>
                    {p.badge && (
                      <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                        {p.badge}
                      </span>
                    )}
                    {/* Audit trail (12/2026): which machine IP created /
                        edited this product, and when. Products created
                        before tracking shipped have no record. */}
                    {auditLoaded === false ? (
                      <div className="text-[11px] text-amber-600 mt-1">
                        Cần đăng nhập lại để xem lịch sử
                      </div>
                    ) : auditLoaded ? (
                      <div className="text-[11px] text-gray-400 mt-1 leading-relaxed">
                        {p.createdAt || p.updatedByIp ? (
                          <>
                            {p.createdAt ? (
                              <div>
                                Tạo: {fmtAuditTime(p.createdAt)}
                                {p.createdByIp ? ` • IP ${p.createdByIp}` : ""}
                              </div>
                            ) : (
                              <div>Tạo: — (trước khi bật tracking)</div>
                            )}
                            {p.updatedByIp && p.updatedAt && p.updatedAt !== p.createdAt && (
                              <div>
                                Sửa: {fmtAuditTime(p.updatedAt)}
                                {p.updatedByIp ? ` • IP ${p.updatedByIp}` : ""}
                              </div>
                            )}
                          </>
                        ) : (
                          <div>Chưa có lịch sử (tạo trước khi bật tracking)</div>
                        )}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-gray-500 text-xs">
                    {catLabel(p)}
                  </td>
                  <td className="px-4 py-3 font-semibold text-primary text-xs">
                    {displayPrice(p)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {p.featured ? "⭐" : "—"}
                  </td>
                  <td className="px-4 py-3 text-right space-x-3">
                    <button
                      onClick={() => onEdit(p)}
                      className="text-blue-500 hover:underline font-medium"
                    >
                      Sửa
                    </button>
                    <button
                      onClick={() => onDelete(p.id)}
                      className="text-red-400 hover:underline font-medium"
                    >
                      Xóa
                    </button>
                  </td>
                </tr>
                  ))}
                </Fragment>
              ))}
              {products.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-gray-400">
                    Không có sản phẩm
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
          {totalItems > shownCount ? (
            <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-center bg-white">
              <button
                onClick={onLoadMore}
                className="px-4 py-2 text-sm font-semibold border border-gray-300 rounded-md hover:border-primary hover:text-primary transition-colors"
              >
                Xem thêm ({totalItems - shownCount} sản phẩm)
              </button>
            </div>
          ) : totalItems > 20 ? (
            <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-center bg-white">
              <button
                onClick={onShowLess}
                className="px-4 py-2 text-sm font-semibold border border-gray-300 rounded-md hover:border-primary hover:text-primary transition-colors"
              >
                Thu gọn
              </button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

/* ── Product form ── */
function ProductForm({ product, categories, subcategories, onSave, onCancel }) {
  const isNew = !product.id;
  // derive _parentSlug from existing brand when editing
  const initParent = () => {
    if (!product.category) return '';
    const sub = subcategories.find(s => s.slug === product.category);
    return sub?.parentSlug ?? '';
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
  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }
  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    const saved = await onSave(fromProductForm(form));
    setSaving(false);
    if (saved) showToast("✅ Đã lưu!");
  }
  return (
    <div className="min-h-screen bg-gray-50">
      <AdminNav title="📦 Sản Phẩm" />
      {toast && (
        <div className="fixed top-5 right-5 bg-green-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl shadow-lg z-50">
          {toast}
        </div>
      )}
      <div className="max-w-5xl mx-auto px-6 pt-4">
        <button type="button" onClick={onCancel} className="text-sm text-primary font-semibold hover:underline">← Quay lại danh sách</button>
      </div>
      <form
        onSubmit={handleSubmit}
        className="max-w-5xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-3 gap-6"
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
              onChange={(e) => set("name", e.target.value)}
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
                const slug = e.target.value;
                set('category', slug);
                const sub = subcategories.find(s => s.slug === slug);
                if (sub) set('subcatLabel', sub.label);
                // if parent not set yet, infer it
                if (!form._parentSlug && sub?.parentSlug) set('_parentSlug', sub.parentSlug);
              }}
            >
              <option value="">-- Chọn thương hiệu --</option>
              {brandOpts.map((s) => (
                <option key={s.slug} value={s.slug}>{s.label}</option>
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
            <label className={label}>Slug URL (tự tạo nếu trống)</label>
            <input
              className={inp}
              placeholder="hop-qua-tet-phu-quy"
              value={form.slug}
              onChange={(e) => set("slug", e.target.value)}
            />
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
            <p className="text-[11px] text-gray-400 mt-1">Mỗi dòng: tên | giá | giá gốc | tổng suất sale | đã lấy. Ví dụ: 1 HP | 7900000 | 8900000 | 5 | 2. Các cột sale cuối có thể bỏ trống; nếu biến thể không có sale riêng thì dùng sale chung của sản phẩm (mục Khuyến mãi / Sale).</p>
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
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("all");
  const [visibleCount, setVisibleCount] = useState(20);
  const [sortMode, setSortMode] = useState("newest");
  // null = not loaded yet, true = audit endpoint (tracking available),
  // false = public fallback (session expired, no tracking).
  const [auditLoaded, setAuditLoaded] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setVisibleCount(20);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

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
    let res = await adminFetch(`${API}/api/admin/products-audit`, {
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

  // Client-side filter: fixes parent-category tabs (product.category is a brand slug, so match via the brand's parentSlug) and makes search stronger (diacritic-insensitive, matches brand/parent labels and price digits)
  const filtered = useMemo(() => {
    const norm = (s) =>
      String(s ?? "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    const q = norm(search.trim());
    const qDigits = q.replace(/\D/g, "");
    return products.filter((p) => {
      if (filterCat !== "all") {
        const sub = subcategories.find((s) => s.slug === p.category);
        if (sub?.parentSlug !== filterCat && p.category !== filterCat) return false;
      }
      if (!q) return true;
      const brand = subcategories.find((s) => s.slug === p.category);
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
  }, [products, search, filterCat, categories, subcategories]);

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

  async function handleDelete(id) {
    let fullList = [];
    try {
      fullList = await fetchAllProductsRaw();
    } catch {
      alert("Không tải được danh sách sản phẩm hiện tại để xóa.");
      return;
    }
    const p = fullList.find((pr) => pr.id === id);
    if (
      !(await askConfirm({
        title: "Xóa sản phẩm?",
        message: `"${p?.name}" sẽ bị xóa khỏi website.`,
        confirmLabel: "Xóa",
        danger: true,
      }))
    )
      return;
    const updated = fullList.filter((pr) => pr.id !== id);
    const res = await adminFetch(`${API}/api/products`, {
      method: "PUT",
      headers: adminHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(updated),
    });
    if (res.ok) await loadProducts();
    else alert("Xóa thất bại – kiểm tra server");
  }

  function handleAuth() {
    sessionStorage.setItem("qmg_admin", "1");
    setAuthed(true);
  }

  if (!authed) return <AdminLogin onAuth={handleAuth} />;

  if (editing !== null)
    return (
      <>
        {confirmDialog}
        <ProductForm
        product={editing}
        categories={categories}
        subcategories={subcategories}
        onSave={handleSave}
        onCancel={() => setEditing(null)}
      />
      </>
    );

  return (
    <div className="min-h-screen bg-gray-50">
      <AdminNav title="📦 Sản Phẩm" />
      {confirmDialog}
      <ProductList
        products={sorted}
        total={filtered.length}
        sortMode={sortMode}
        sortModes={SORT_MODES}
        onSortChange={setSortMode}
        grouped={sortMode === "brand"}
        auditLoaded={auditLoaded}
        search={searchInput}
        filterCat={filterCat}
        categories={categories}
        subcategories={subcategories}
        loading={loading}
        visibleCount={visibleCount}
        onSearchChange={setSearchInput}
        onFilterCatChange={(v) => {
          setFilterCat(v);
          setVisibleCount(20);
        }}
        onLoadMore={() => setVisibleCount((v) => v + 20)}
        onShowLess={() => setVisibleCount(20)}
        onAdd={() => setEditing({ ...EMPTY_PRODUCT })}
        onEdit={(p) => setEditing({ ...p })}
        onDelete={handleDelete}
      />
    </div>
  );
}
