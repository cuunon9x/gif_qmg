import { useState, useEffect, useMemo } from 'react'
import { API, AdminLogin, AdminLayout, ImageUploader, slugify, adminHeaders, adminFetch, checkApiHealth, useConfirm, AuditLine } from '../components/AdminShared'

const COLOR_PRESETS = [
  { label: 'Đỏ Tết',     value: 'from-red-700 to-red-500' },
  { label: 'Vàng',       value: 'from-amber-600 to-yellow-500' },
  { label: 'Tím hồng',   value: 'from-purple-700 to-pink-500' },
  { label: 'Xanh lá',    value: 'from-green-700 to-green-500' },
  { label: 'Xanh dương', value: 'from-blue-700 to-blue-500' },
  { label: 'Vàng gold',  value: 'from-primary to-primary-dark' },
]

const EMPTY_CAT = {
  slug: '', label: '', shortLabel: '', description: '',
  icon: '', image: '', color: 'from-red-700 to-red-500',
  count: '', isService: false,
}

const EMPTY_SUB = {
  id: null, slug: '', label: '', parentSlug: '', icon: '', image: '', order: '',
}

function toCatForm(c) {
  return { ...c, count: c.count ?? '', isService: c.isService ?? false }
}

function fromCatForm(f) {
  return {
    ...f,
    slug: f.slug.trim() || slugify(f.label),
    count: f.count === '' ? null : Number(f.count),
    isService: Boolean(f.isService),
  }
}

function fromSubForm(f) {
  return {
    ...f,
    // id is the stable int identity (12/2026 migration) — never edited
    // by hand; a new subcategory gets its id from the server.
    id: f.id != null && Number(f.id) > 0 ? Number(f.id) : null,
    slug: f.slug.trim() || slugify(f.label),
    order: f.order === '' ? null : Number(f.order),
  }
}

/* ── Sortable column header ── */
function SortTh({ sortKey, current, dir, onSort, className = '', children }) {
  const active = current === sortKey
  return (
    <th
      className={`px-4 py-3 font-semibold text-gray-600 cursor-pointer select-none hover:text-primary transition-colors ${className}`}
      onClick={() => onSort(sortKey)}
    >
      <span className="inline-flex items-center gap-1">
        {children}
        <span className="text-[10px] leading-none">
          {active ? (dir === 'asc' ? '▲' : '▼') : <span className="opacity-30">⇅</span>}
        </span>
      </span>
    </th>
  )
}

// Diacritic-insensitive search (same as the products page): 'daikin'
// matches 'Daikin', 'may lanh' matches 'Máy Lạnh'.
function normSearch(s) {
  return String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

/* ── Category list ── */
function CategoryList({ categories, loading, onAdd, onEdit, onDelete, onRestore, auditLoaded }) {
  const [sortKey, setSortKey] = useState('label')
  const [sortDir, setSortDir] = useState('asc')
  const [search, setSearch] = useState('')

  function handleSort(key) {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
  }

  // Search (12/2026): label / slug / shortLabel, diacritic-insensitive.
  const filtered = useMemo(() => {
    const q = normSearch(search.trim())
    if (!q) return categories
    return categories.filter((c) =>
      [c.label, c.slug, c.shortLabel].some((v) => normSearch(v).includes(q)),
    )
  }, [categories, search])

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      let av = a[sortKey] ?? ''
      let bv = b[sortKey] ?? ''
      if (sortKey === 'count') { av = Number(av) || 0; bv = Number(bv) || 0 }
      else { av = String(av).toLowerCase(); bv = String(bv).toLowerCase() }
      if (av < bv) return sortDir === 'asc' ? -1 : 1
      if (av > bv) return sortDir === 'asc' ? 1 : -1
      return 0
    })
  }, [filtered, sortKey, sortDir])

  return (
    <div className="p-6 mt-3">
      <div className="flex justify-between items-center flex-wrap gap-3 mb-5 mt-3">
        <p className="text-sm text-gray-500">{sorted.length} / {categories.length} danh mục</p>
        <div className="flex items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên, slug..."
            className="w-64 max-w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
          />
          <button onClick={onAdd}
            className="bg-primary text-white font-bold px-5 py-2 rounded-lg hover:bg-primary-dark transition-colors text-sm">
            + Thêm Danh Mục
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 text-gray-400">
          <div className="text-3xl mb-3">⏳</div>
          <p>Đang tải... (đảm bảo server đang chạy: <code>npm run server</code>)</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm overflow-auto">
          <table className="w-full text-sm min-w-[540px]">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 w-16">Ảnh</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 w-14">Icon</th>
                <SortTh sortKey="label" current={sortKey} dir={sortDir} onSort={handleSort} className="text-left">Tên danh mục</SortTh>
                <SortTh sortKey="slug"  current={sortKey} dir={sortDir} onSort={handleSort} className="text-left">Slug</SortTh>
                <SortTh sortKey="count" current={sortKey} dir={sortDir} onSort={handleSort} className="text-center">Số SP</SortTh>
                <th className="text-center px-4 py-3 font-semibold text-gray-600">Dịch vụ</th>
                <th className="w-28"></th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((c, i) => (
                <tr key={c.slug} className={`border-b last:border-0 ${i % 2 ? 'bg-gray-50/50' : ''} ${c.deactivated ? 'opacity-60' : ''}`}>
                  <td className="px-4 py-3">
                    <img src={c.image || ''} alt="" className="w-12 h-12 object-cover rounded-lg bg-gray-100"
                      onError={e => { e.target.src = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48'><rect fill='%23f3f4f6' width='48' height='48'/></svg>" }} />
                  </td>
                  <td className="px-4 py-3 text-2xl">{c.icon}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-gray-800">
                      {c.label}{" "}
                      {c.deactivated && (
                        <span className="text-xs bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full align-middle">Đã ẩn</span>
                      )}
                    </div>
                    {c.shortLabel && <div className="text-xs text-gray-400">{c.shortLabel}</div>}
                    <AuditLine item={c} auditLoaded={auditLoaded} />
                  </td>
                  <td className="px-4 py-3 text-gray-400 text-xs font-mono">{c.slug}</td>
                  <td className="px-4 py-3 text-center text-gray-600">{c.count ?? '—'}</td>
                  <td className="px-4 py-3 text-center">{c.isService ? '✅' : '—'}</td>
                  <td className="px-4 py-3 text-right space-x-3">
                    <button onClick={() => onEdit(c)} className="text-blue-500 hover:underline font-medium">Sửa</button>
                    {c.deactivated ? (
                      <button onClick={() => onRestore(c.slug)} className="text-green-600 hover:underline font-medium">Hiện lại</button>
                    ) : (
                      <button onClick={() => onDelete(c.slug)} className="text-red-400 hover:underline font-medium">Ẩn</button>
                    )}
                  </td>
                </tr>
              ))}
              {sorted.length === 0 && (
                <tr><td colSpan={7} className="text-center py-16 text-gray-400">
                  {categories.length === 0 ? (
                    <>
                      <div className="text-4xl mb-3">📂</div>
                      <p>Chưa có danh mục nào. Nhấn <strong>+ Thêm Danh Mục</strong> để bắt đầu.</p>
                    </>
                  ) : (
                    <>
                      <div className="text-4xl mb-3">🔍</div>
                      <p>Không tìm thấy danh mục nào khớp với “{search.trim()}”.</p>
                      <button onClick={() => setSearch('')} className="mt-3 text-sm text-primary font-semibold hover:underline">Xóa tìm kiếm</button>
                    </>
                  )}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

/* ── Category form ── */
function CategoryForm({ category, onSave, onCancel }) {
  const isNew = !category.slug
  const originalSlug = isNew ? null : category.slug
  const [form, setForm] = useState(isNew ? { ...EMPTY_CAT } : toCatForm(category))
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState('')
  const inp   = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary'
  const label = 'block text-xs font-semibold text-gray-600 mb-1'
  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }
  function showToast(msg) { setToast(msg); setTimeout(() => setToast(''), 2500) }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    const saved = await onSave(fromCatForm(form), originalSlug)
    setSaving(false)
    if (saved) showToast(isNew ? '✅ Đã thêm danh mục!' : '✅ Đã lưu!')
  }

  return (
    <AdminLayout>
      {toast && (
        <div className="fixed top-5 right-5 bg-green-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl shadow-lg z-50">
          {toast}
        </div>
      )}
      <div className="px-6 pt-4">
        <button type="button" onClick={onCancel} className="text-sm text-primary font-semibold hover:underline">← Quay lại danh sách</button>
      </div>
      <form onSubmit={handleSubmit} className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-5">

        <div className="sm:col-span-2">
          <label className={label}>Ảnh danh mục</label>
          <ImageUploader value={form.image} onChange={v => set('image', v)} />
        </div>

        <div className="sm:col-span-2">
          <label className={label}>Tên danh mục *</label>
          <input required className={inp} placeholder="Ví dụ: Valentine, Ngày Độc Lập..."
            value={form.label} onChange={e => set('label', e.target.value)} />
        </div>

        <div>
          <label className={label}>Tên ngắn</label>
          <input className={inp} placeholder="Valentine" value={form.shortLabel} onChange={e => set('shortLabel', e.target.value)} />
        </div>
        <div>
          <label className={label}>Slug URL (tự tạo nếu trống)</label>
          <input className={inp} placeholder="valentine" value={form.slug} onChange={e => set('slug', e.target.value)} />
        </div>

        <div>
          <label className={label}>Icon (emoji)</label>
          <input className={inp} placeholder="💝" value={form.icon} onChange={e => set('icon', e.target.value)} />
        </div>
        <div>
          <label className={label}>Số sản phẩm (để trống = ẩn)</label>
          <input type="number" className={inp} min={0} value={form.count} onChange={e => set('count', e.target.value)} />
        </div>

        <div className="sm:col-span-2">
          <label className={label}>Màu gradient (hiển thị trên website)</label>
          <div className="flex flex-wrap gap-2 mb-2">
            {COLOR_PRESETS.map(p => (
              <button key={p.value} type="button" onClick={() => set('color', p.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all bg-gradient-to-r ${p.value} text-white ${form.color === p.value ? 'ring-2 ring-offset-1 ring-gray-600 scale-105' : 'opacity-75 hover:opacity-100'}`}>
                {p.label}
              </button>
            ))}
          </div>
          <input className={inp} placeholder="from-red-700 to-red-500"
            value={form.color} onChange={e => set('color', e.target.value)} />
        </div>

        <div className="sm:col-span-2">
          <label className={label}>Mô tả</label>
          <textarea rows={3} className={inp} value={form.description} onChange={e => set('description', e.target.value)} />
        </div>

        <div className="sm:col-span-2 flex items-center gap-2">
          <input type="checkbox" id="isService" checked={form.isService}
            onChange={e => set('isService', e.target.checked)} className="w-4 h-4 accent-primary" />
          <label htmlFor="isService" className="text-sm font-semibold text-gray-700 cursor-pointer">
            ✏️ Đây là danh mục dịch vụ (không có trang sản phẩm riêng)
          </label>
        </div>

        <div className="sm:col-span-2 flex gap-3 pt-2">
          <button type="submit" disabled={saving}
            className="bg-primary text-white font-bold px-8 py-2.5 rounded-lg hover:bg-primary-dark transition-colors disabled:opacity-50">
            {saving ? 'Đang lưu...' : '💾 Lưu Danh Mục'}
          </button>
          <button type="button" onClick={onCancel}
            className="border border-gray-300 text-gray-600 font-semibold px-6 py-2.5 rounded-lg hover:bg-gray-50 transition-colors">
            Hủy
          </button>
        </div>
      </form>
    </AdminLayout>
  )
}

/* ── Subcategory list ── */
function SubcategoryList({ subcategories, categories, loading, onAdd, onEdit, onDelete, onRestore, auditLoaded }) {
  const [sortKey, setSortKey] = useState('parentSlug')
  const [sortDir, setSortDir] = useState('asc')
  const [search, setSearch] = useState('')

  function handleSort(key) {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
  }

  // Search (12/2026): brand label / slug / parent category label / slug —
  // searching the parent name finds every brand under it.
  const filtered = useMemo(() => {
    const q = normSearch(search.trim())
    if (!q) return subcategories
    return subcategories.filter((s) => {
      const parent = categories.find((c) => c.slug === s.parentSlug)
      return [s.label, s.slug, parent?.label, parent?.slug, s.parentSlug]
        .some((v) => normSearch(v).includes(q))
    })
  }, [subcategories, categories, search])

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      let av, bv
      if (sortKey === 'parentLabel') {
        av = categories.find(c => c.slug === a.parentSlug)?.label ?? a.parentSlug ?? ''
        bv = categories.find(c => c.slug === b.parentSlug)?.label ?? b.parentSlug ?? ''
        av = av.toLowerCase(); bv = bv.toLowerCase()
      } else if (sortKey === 'order') {
        av = Number(a.order ?? 9999); bv = Number(b.order ?? 9999)
      } else {
        av = String(a[sortKey] ?? '').toLowerCase()
        bv = String(b[sortKey] ?? '').toLowerCase()
      }
      if (av < bv) return sortDir === 'asc' ? -1 : 1
      if (av > bv) return sortDir === 'asc' ? 1 : -1
      return 0
    })
  }, [filtered, categories, sortKey, sortDir])

  return (
    <div className="p-6 mt-3">
      <div className="flex justify-between items-center flex-wrap gap-3 mb-5 mt-3">
        <p className="text-sm text-gray-500">{sorted.length} / {subcategories.length} thương hiệu / danh mục con</p>
        <div className="flex items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm thương hiệu theo tên, slug, danh mục cha..."
            className="w-64 max-w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
          />
          <button onClick={onAdd}
            className="bg-amber-600 text-white font-bold px-5 py-2 rounded-lg hover:bg-amber-700 transition-colors text-sm">
            + Thêm Thương Hiệu
          </button>
        </div>
      </div>
      {loading ? (
        <div className="text-center py-20 text-gray-400"><div className="text-3xl mb-3">⏳</div><p>Đang tải...</p></div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm overflow-auto">
          <table className="w-full text-sm min-w-[540px]">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 w-14">Icon</th>
                <SortTh sortKey="label"       current={sortKey} dir={sortDir} onSort={handleSort} className="text-left">Tên thương hiệu</SortTh>
                <SortTh sortKey="slug"        current={sortKey} dir={sortDir} onSort={handleSort} className="text-left">Slug</SortTh>
                <SortTh sortKey="parentLabel" current={sortKey} dir={sortDir} onSort={handleSort} className="text-left">Danh mục cha</SortTh>
                <SortTh sortKey="order"       current={sortKey} dir={sortDir} onSort={handleSort} className="text-center">Thứ tự</SortTh>
                <th className="w-28"></th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((s, i) => {
                const parent = categories.find(c => c.slug === s.parentSlug)
                const key = s.id != null ? String(s.id) : s.slug
                return (
                  <tr key={key} className={`border-b last:border-0 ${i % 2 ? 'bg-gray-50/50' : ''} ${s.deactivated ? 'opacity-60' : ''}`}>
                    <td className="px-4 py-3 text-2xl">{s.icon || '🏷️'}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-800">
                        {s.label}{" "}
                        {s.deactivated && (
                          <span className="text-xs bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full align-middle">Đã ẩn</span>
                        )}
                      </div>
                      <AuditLine item={s} auditLoaded={auditLoaded} />
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-xs font-mono">{s.slug}</td>
                    <td className="px-4 py-3 text-gray-600 text-xs">
                      {parent ? `${parent.icon || ''} ${parent.label}` : <span className="text-red-400">{s.parentSlug}</span>}
                    </td>
                    <td className="px-4 py-3 text-center text-gray-500">{s.order ?? '—'}</td>
                    <td className="px-4 py-3 text-right space-x-3">
                      <button onClick={() => onEdit(s)} className="text-blue-500 hover:underline font-medium">Sửa</button>
                      {s.deactivated ? (
                        <button onClick={() => onRestore(key)} className="text-green-600 hover:underline font-medium">Hiện lại</button>
                      ) : (
                        <button onClick={() => onDelete(key)} className="text-red-400 hover:underline font-medium">Ẩn</button>
                      )}
                    </td>
                  </tr>
                )
              })}
              {sorted.length === 0 && (
                <tr><td colSpan={6} className="text-center py-16 text-gray-400">
                  {subcategories.length === 0 ? (
                    <>
                      <div className="text-4xl mb-3">🏷️</div>
                      <p>Chưa có thương hiệu nào.</p>
                    </>
                  ) : (
                    <>
                      <div className="text-4xl mb-3">🔍</div>
                      <p>Không tìm thấy thương hiệu nào khớp với “{search.trim()}”.</p>
                      <button onClick={() => setSearch('')} className="mt-3 text-sm text-primary font-semibold hover:underline">Xóa tìm kiếm</button>
                    </>
                  )}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

/* ── Subcategory form ── */
function SubcategoryForm({ subcategory, categories, onSave, onCancel }) {
  // A new subcategory has no id and no slug; an existing one has both
  // (id is the stable int identity — 12/2026 migration; slug is the URL
  // key and stays editable).
  const isNew = subcategory.id == null && !subcategory.slug
  const originalKey = isNew ? null : (subcategory.id != null ? String(subcategory.id) : subcategory.slug)
  const [form, setForm] = useState({ ...EMPTY_SUB, ...subcategory, order: subcategory.order ?? '' })
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState('')
  const inp   = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary'
  const label = 'block text-xs font-semibold text-gray-600 mb-1'
  const parentCats = categories.filter(c => !c.isService)

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }
  function showToast(msg) { setToast(msg); setTimeout(() => setToast(''), 2500) }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    const saved = await onSave(fromSubForm(form), originalKey)
    setSaving(false)
    if (saved) showToast(isNew ? '✅ Đã thêm thương hiệu!' : '✅ Đã lưu!')
  }

  return (
    <AdminLayout>
      {toast && (
        <div className="fixed top-5 right-5 bg-green-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl shadow-lg z-50">
          {toast}
        </div>
      )}
      <div className="px-6 pt-4">
        <button type="button" onClick={onCancel} className="text-sm text-primary font-semibold hover:underline">← Quay lại danh sách</button>
      </div>
      <form onSubmit={handleSubmit} className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-5">

        <div className="sm:col-span-2">
          <label className={label}>Ảnh thương hiệu (logo / banner)</label>
          <ImageUploader value={form.image} onChange={v => set('image', v)} />
        </div>

        <div className="sm:col-span-2">
          <label className={label}>Tên thương hiệu *</label>
          <input required className={inp} placeholder="Ví dụ: Daikin, LG, Samsung..."
            value={form.label} onChange={e => set('label', e.target.value)} />
        </div>

        <div>
          <label className={label}>Slug URL (tự tạo nếu trống)</label>
          <input className={inp} placeholder="daikin" value={form.slug} onChange={e => set('slug', e.target.value)} />
        </div>

        {!isNew && form.id != null && (
          <div>
            <label className={label}>ID (số int, không đổi được)</label>
            <input className={`${inp} bg-gray-100 text-gray-500`} readOnly value={form.id} />
          </div>
        )}

        <div>
          <label className={label}>Icon (emoji)</label>
          <input className={inp} placeholder="❄️" value={form.icon} onChange={e => set('icon', e.target.value)} />
        </div>

        <div>
          <label className={label}>Danh mục cha *</label>
          <select required className={inp} value={form.parentSlug} onChange={e => set('parentSlug', e.target.value)}>
            <option value="">-- Chọn danh mục cha --</option>
            {parentCats.map(c => (
              <option key={c.slug} value={c.slug}>{c.icon ? c.icon + ' ' : ''}{c.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className={label}>Thứ tự hiển thị</label>
          <input type="number" className={inp} min={0} placeholder="0"
            value={form.order} onChange={e => set('order', e.target.value)} />
        </div>

        <div className="sm:col-span-2 flex gap-3 pt-2">
          <button type="submit" disabled={saving}
            className="bg-amber-600 text-white font-bold px-8 py-2.5 rounded-lg hover:bg-amber-700 transition-colors disabled:opacity-50">
            {saving ? 'Đang lưu...' : '💾 Lưu Thương Hiệu'}
          </button>
          <button type="button" onClick={onCancel}
            className="border border-gray-300 text-gray-600 font-semibold px-6 py-2.5 rounded-lg hover:bg-gray-50 transition-colors">
            Hủy
          </button>
        </div>
      </form>
    </AdminLayout>
  )
}

/* ── Main ── */
export default function AdminCategoriesPage() {
  const [authed,        setAuthed]        = useState(sessionStorage.getItem('qmg_admin') === '1')
  const [askConfirm, confirmDialog] = useConfirm()
  const [categories,    setCategories]    = useState([])
  const [subcategories, setSubcategories] = useState([])
  const [tab,           setTab]           = useState('parent')   // 'parent' | 'sub'
  const [editing,       setEditing]       = useState(null)       // null=list | obj=form
  const [editingSub,    setEditingSub]    = useState(null)
  // Detail views always open at the top (12/2026): list <-> form is a
  // state change on the same route, so the router's ScrollToTop does not
  // run and the form would open at the list's scroll position.
  useEffect(() => {
    if (editing !== null || editingSub !== null) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [editing, editingSub])
  const [loading,       setLoading]       = useState(false)

  // null = not loaded yet, true = audit endpoint (tracking available),
  // false = public fallback (session expired, no tracking).
  const [auditLoaded, setAuditLoaded] = useState(null)

  useEffect(() => { if (authed) load() }, [authed])

  async function load() {
    setLoading(true)
    try {
      await checkApiHealth()
      // Prefer the audit endpoints (items WITH created/updated IP + time,
      // including deactivated ones); fall back to the public lists when
      // the admin session expired, so the list still loads.
      const fetchAuditOrPublic = async (path) => {
        // Audit path is /api/admin/audit/<collection> — strip the leading /api/
// from the public path first (12/2026 bug: '/api/admin/audit/api/categories'
// 404'd because the route only matches one segment after /audit/).
const auditRes = await adminFetch(`${API}/api/admin/audit/${path.replace(/^\/api\//, '')}`, { headers: adminHeaders() })
        if (auditRes.status === 401) return { res: await adminFetch(`${API}${path}`, { headers: adminHeaders() }), audit: false }
        return { res: auditRes, audit: true }
      }
      const [{ res: catRes, audit: catAudit }, { res: subRes, audit: subAudit }] = await Promise.all([
        fetchAuditOrPublic('/api/categories'),
        fetchAuditOrPublic('/api/subcategories'),
      ])
      setAuditLoaded(catAudit && subAudit)
      if (!catRes.ok) throw new Error(`HTTP ${catRes.status}`)
      setCategories(await catRes.json())
      if (subRes.ok) setSubcategories(await subRes.json())
    } catch {
      alert('❌ Không kết nối được API.\n\nKiểm tra VITE_API_URL và trạng thái backend.')
    }
    setLoading(false)
  }

  /* ─ Parent category CRUD ─ */
  async function persistCats(updated) {
    const res = await adminFetch(`${API}/api/categories`, {
      method: 'PUT',
      headers: adminHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(updated),
    })
    if (res.ok) { setCategories(updated); setEditing(null); return true }
    alert('Lưu thất bại – kiểm tra server')
    return false
  }

  async function handleSaveCat(cat, originalSlug) {
    if (!(await askConfirm({
      title: 'Lưu thay đổi?',
      message: `Lưu danh mục "${cat.label}" lên website.`,
      confirmLabel: 'Lưu',
    }))) return false
    const key = originalSlug ?? cat.slug
    const updated = categories.some(c => c.slug === key)
      ? categories.map(c => c.slug === key ? cat : c)
      : [...categories, cat]
    return persistCats(updated)
  }

  // Soft delete (12/2026): "deleting" only sets deactivated=true — the
  // item stays in Firestore and in this list (dimmed, restorable).
  async function handleDeleteCat(slug) {
    const c = categories.find(c => c.slug === slug)
    if (!(await askConfirm({
      title: 'Ẩn danh mục?',
      message: `"${c?.label}" sẽ bị ẩn khỏi website (không bị xóa hẳn) và có thể hiện lại sau.\nCác sản phẩm trong danh mục này sẽ không bị ẩn theo.`,
      confirmLabel: 'Ẩn',
      danger: true,
    }))) return
    await persistCats(categories.map(c => c.slug === slug ? { ...c, deactivated: true } : c))
  }

  async function handleRestoreCat(slug) {
    await persistCats(categories.map(c => c.slug === slug ? { ...c, deactivated: false } : c))
  }

  /* ─ Subcategory CRUD ─ */
  async function handleSaveSub(sub, originalKey) {
    if (!(await askConfirm({
      title: 'Lưu thay đổi?',
      message: `Lưu thương hiệu "${sub.label}" lên website.`,
      confirmLabel: 'Lưu',
    }))) return false
    // Identity is the int id (12/2026 migration); the slug is only the
    // URL key. Fall back to the slug for a pre-migration item with no id.
    const key = originalKey ?? sub.id ?? sub.slug
    const method = key != null && key !== '' && subcategories.some(s => (s.id != null ? String(s.id) : s.slug) === String(key)) ? 'PUT' : 'POST'
    const url = method === 'PUT'
      ? `${API}/api/subcategories/${encodeURIComponent(String(key))}`
      : `${API}/api/subcategories`
    const res = await adminFetch(url, {
      method,
      headers: adminHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(sub),
    })
    if (res.ok) {
      const saved = await res.json()
      if (method === 'PUT') {
        setSubcategories(prev => prev.map(s => (s.id != null ? String(s.id) : s.slug) === String(key) ? saved : s))
      } else {
        setSubcategories(prev => [...prev, saved])
      }
      setEditingSub(null)
      return true
    }
    alert('Lưu thất bại – kiểm tra server')
    return false
  }

  async function handleDeleteSub(key) {
    const s = subcategories.find(s => (s.id != null ? String(s.id) : s.slug) === String(key))
    if (!(await askConfirm({
      title: 'Ẩn thương hiệu?',
      message: `"${s?.label}" sẽ bị ẩn khỏi website (không bị xóa hẳn) và có thể hiện lại sau.`,
      confirmLabel: 'Ẩn',
      danger: true,
    }))) return
    const res = await adminFetch(`${API}/api/subcategories/${encodeURIComponent(String(key))}`, {
      method: 'DELETE',
      headers: adminHeaders(),
    })
    // DELETE is a soft delete server-side (sets deactivated=true).
    if (res.ok) setSubcategories(prev => prev.map(x => (x.id != null ? String(x.id) : x.slug) === String(key) ? { ...x, deactivated: true } : x))
    else alert('Ẩn thất bại – kiểm tra server')
  }

  async function handleRestoreSub(key) {
    const s = subcategories.find(s => (s.id != null ? String(s.id) : s.slug) === String(key))
    if (!s) return
    const res = await adminFetch(`${API}/api/subcategories/${encodeURIComponent(String(key))}`, {
      method: 'PUT',
      headers: adminHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ ...s, deactivated: false }),
    })
    if (res.ok) {
      const saved = await res.json()
      setSubcategories(prev => prev.map(x => (x.id != null ? String(x.id) : x.slug) === String(key) ? saved : x))
    } else alert('Hiện lại thất bại – kiểm tra server')
  }

  function handleAuth() { sessionStorage.setItem('qmg_admin', '1'); setAuthed(true) }

  if (!authed) return <AdminLogin onAuth={handleAuth} />

  if (editing !== null) return (
    <>{confirmDialog}<CategoryForm category={editing} onSave={handleSaveCat} onCancel={() => setEditing(null)} /></>
  )

  if (editingSub !== null) return (
    <>{confirmDialog}<SubcategoryForm subcategory={editingSub} categories={categories} onSave={handleSaveSub} onCancel={() => setEditingSub(null)} /></>
  )

  return (
    <AdminLayout>
      {confirmDialog}

      {/* Tab switcher */}
      <div className="px-6 pt-4 flex gap-2">
        <button
          onClick={() => setTab('parent')}
          className={`px-5 py-2 rounded-full text-sm font-semibold transition-colors ${tab === 'parent' ? 'bg-primary text-white' : 'border border-gray-300 text-gray-600 hover:border-primary hover:text-primary'}`}
        >
          📂 Danh Mục Cha ({categories.length})
        </button>
        <button
          onClick={() => setTab('sub')}
          className={`px-5 py-2 rounded-full text-sm font-semibold transition-colors ${tab === 'sub' ? 'bg-amber-600 text-white' : 'border border-gray-300 text-gray-600 hover:border-amber-500 hover:text-amber-600'}`}
        >
          🏷️ Thương Hiệu / Danh Mục Con ({subcategories.length})
        </button>
      </div>

      {tab === 'parent' ? (
        <CategoryList
          categories={categories} loading={loading}
          onAdd={() => setEditing({ ...EMPTY_CAT })}
          onEdit={c => setEditing({ ...c })}
          onDelete={handleDeleteCat}
          onRestore={handleRestoreCat}
          auditLoaded={auditLoaded}
        />
      ) : (
        <SubcategoryList
          subcategories={subcategories} categories={categories} loading={loading}
          onAdd={() => setEditingSub({ ...EMPTY_SUB })}
          onEdit={s => setEditingSub({ ...s })}
          onDelete={handleDeleteSub}
          onRestore={handleRestoreSub}
          auditLoaded={auditLoaded}
        />
      )}
    </AdminLayout>
  )
}
