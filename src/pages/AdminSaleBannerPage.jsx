import { useState, useEffect } from 'react'
import { API, AdminLogin, AdminLayout, adminHeaders, adminFetch, ImageUploader, useConfirm, fmtAuditTime } from '../components/AdminShared'
import { SALE_BANNER_THEMES, SALE_BANNER_THEME_KEYS, saleBannerTheme } from '../lib/saleBannerThemes'

const EMPTY = { active: false, image: '', title: '', subtitle: '', ctaText: '', ctaLink: '', theme: 'red' }

/* ── Admin: Banner Sale (one campaign for the homepage sale section) ── */
export default function AdminSaleBannerPage() {
  const [authed, setAuthed] = useState(sessionStorage.getItem('qmg_admin') === '1')
  const [form, setForm] = useState(EMPTY)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState('')
  const [askConfirm, confirmDialog] = useConfirm()

  const inp = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary'
  const label = 'block text-xs font-semibold text-gray-600 mb-1'

  useEffect(() => {
    if (!authed) return
    adminFetch(`${API}/api/sale-banner`, { headers: adminHeaders() })
      .then((r) => r.json())
      .then((j) => setForm({ ...EMPTY, ...(j && typeof j === 'object' ? j : {}) }))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [authed])

  function set(k, v) { setForm((f) => ({ ...f, [k]: v })) }

  function showToast(msg) {
    setToast(msg)
    setTimeout(() => setToast(''), 2500)
  }

  async function handleSave(e) {
    e.preventDefault()
    if (!(await askConfirm({
      title: 'Lưu thay đổi?',
      message: 'Lưu banner sale lên website.',
      confirmLabel: 'Lưu',
    }))) return
    setSaving(true)
    let ok = false
    try {
      const res = await adminFetch(`${API}/api/sale-banner`, {
        method: 'PUT',
        headers: adminHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(form),
      })
      ok = res.ok
      // Refresh the audit timestamps from the stamped response (the
      // server is authoritative for createdAt/updatedAt).
      if (ok) {
        const j = await res.json().catch(() => null)
        if (j) setForm((f) => ({ ...f, createdAt: j.createdAt ?? f.createdAt, updatedAt: j.updatedAt ?? f.updatedAt }))
      }
    } catch { /* fall through */ }
    setSaving(false)
    if (ok) showToast('✅ Đã lưu!')
    else alert('Lưu thất bại – kiểm tra server đang chạy')
  }

  function handleAuth() { sessionStorage.setItem('qmg_admin', '1'); setAuthed(true) }

  const theme = saleBannerTheme(form.theme)

  if (!authed) return <AdminLogin onAuth={handleAuth} />

  return (
    <AdminLayout>
      {confirmDialog}
      {toast && <div className="fixed top-5 right-5 bg-green-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl shadow-lg z-50">{toast}</div>}
      <form onSubmit={handleSave} className="max-w-2xl mx-auto p-6 grid grid-cols-1 gap-5">
        {/* Live preview of the banner frame (same split layout as the homepage:
            white section outside, theme color inside the frame, around the photo) */}
        <div>
          <label className={label}>Xem trước trên trang chủ</label>
          <div className="relative rounded-2xl overflow-hidden bg-white p-3 shadow">
            <div className="relative rounded-xl overflow-hidden grid sm:grid-cols-[55%_45%] text-white shadow">
              <div className={`relative ${theme.panel} p-5 flex flex-col justify-center`}>
                <span className="font-semibold text-xs uppercase tracking-widest text-amber-200">Khuyến mãi có hạn</span>
                <div className="text-2xl font-bold mt-1">{form.title || 'Ưu đãi đặc biệt'}</div>
                {form.subtitle && <div className="text-white/85 text-sm mt-1">{form.subtitle}</div>}
                {form.ctaText && (
                  <div className="mt-3">
                    <span className="cta-pulse inline-block bg-amber-400 text-red-900 font-bold px-4 py-1.5 rounded-full text-xs">{form.ctaText}</span>
                  </div>
                )}
              </div>
              <div className={`relative ${theme.panel} p-3 flex`}>
                <div className="relative flex-1 min-h-[120px] rounded-lg overflow-hidden">
                  {form.image && <img src={form.image} alt="" className="absolute inset-0 w-full h-full object-cover" />}
                </div>
              </div>
            </div>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
          <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} className="w-4 h-4 accent-red-600" />
          Hiển thị banner này trên trang chủ (tắt để về mặc định “Ưu đãi cuối tuần”)
        </label>

        <div>
          <label className={label}>Ảnh banner (khuyến nghị 1600 × 600, ảnh ngang)</label>
          <ImageUploader value={form.image} onChange={(v) => set('image', v)} />
        </div>

        <div>
          <label className={label}>Màu nền banner (màu bên trong khung, bao quanh cả ảnh; ngoài khung là nền trắng)</label>
          <div className="flex flex-wrap gap-2">
            {SALE_BANNER_THEME_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => set('theme', key)}
                className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${form.theme === key ? 'border-primary ring-2 ring-primary/40 bg-white text-gray-800' : 'border-gray-300 bg-white text-gray-600'}`}
              >
                <span className={`h-4 w-4 rounded-full ${SALE_BANNER_THEMES[key].swatch}`} />
                {SALE_BANNER_THEMES[key].label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className={label}>Tiêu đề</label>
          <input className={inp} placeholder="VD: SALE TẾT 2027 – Giảm đến 30%" value={form.title} onChange={(e) => set('title', e.target.value)} />
        </div>

        <div>
          <label className={label}>Mô tả ngắn (không bắt buộc)</label>
          <input className={inp} placeholder="VD: Giảm giá theo suất — hết suất là hết ưu đãi" value={form.subtitle} onChange={(e) => set('subtitle', e.target.value)} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={label}>Nút bấm (không bắt buộc)</label>
            <input className={inp} placeholder="VD: Xem ngay" value={form.ctaText} onChange={(e) => set('ctaText', e.target.value)} />
          </div>
          <div>
            <label className={label}>Link của nút bấm</label>
            <input className={inp} placeholder="VD: /may-lanh" value={form.ctaLink} onChange={(e) => set('ctaLink', e.target.value)} />
          </div>
        </div>

        <p className="text-xs text-gray-400">
          Lưu xong, banner hiện ngay trên trang chủ (tối đa 1 phút do bộ nhớ đệm). Đổi mùa sale mới chỉ cần up ảnh + đổi tiêu đề rồi lưu lại — không cần sửa code.
        </p>

        {/* Audit trail (12/2026): times only — the public GET strips the
            IPs; the full record (with IPs) is stored server-side. */}
        {(form.createdAt || form.updatedAt) && (
          <p className="text-[11px] text-gray-400">
            {form.createdAt ? `Tạo: ${fmtAuditTime(form.createdAt)}` : 'Tạo: — (trước khi bật tracking)'}
            {form.updatedAt && form.updatedAt !== form.createdAt ? ` • Sửa: ${fmtAuditTime(form.updatedAt)}` : ''}
          </p>
        )}

        <div>
          <button type="submit" disabled={saving || loading} className="bg-primary text-white font-bold px-6 py-2.5 rounded-lg hover:bg-primary-dark transition-colors disabled:opacity-60">
            {saving ? 'Đang lưu...' : '💾 Lưu thay đổi'}
          </button>
        </div>
      </form>
    </AdminLayout>
  )
}
