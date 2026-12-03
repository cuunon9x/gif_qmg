import { useState, useEffect } from 'react'
import {
  API,
  AdminLogin,
  AdminLayout,
  adminHeaders,
  adminFetch,
  useConfirm,
  AuditLine,
} from '../components/AdminShared'
import { reelIdFromUrl, newContentId } from '../lib/siteContent'

const EMPTY_REEL = { id: '', title: '', views: '', reelUrl: '' }

async function loadList(endpoint) {
  // Prefer the audit endpoint (items WITH created/updated IP + time,
  // including deactivated ones); fall back to the public list when the
  // admin session expired, so the list still loads.
  const auditPath = endpoint.replace(/^\/api\//, '/api/admin/audit/')
  let res = await adminFetch(`${API}${auditPath}`, { headers: adminHeaders() })
  let audit = true
  if (res.status === 401) {
    audit = false
    res = await adminFetch(`${API}${endpoint}`, { headers: adminHeaders() })
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const json = await res.json()
  return { items: Array.isArray(json) ? json : [], audit }
}

async function saveList(endpoint, items) {
  const body = items.map((it, i) => ({ ...it, order: i + 1 }))
  const res = await adminFetch(`${API}${endpoint}`, {
    method: 'PUT',
    headers: adminHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return body
}

function moveItem(list, idx, dir) {
  const next = [...list]
  const j = idx + dir
  if (j < 0 || j >= next.length) return list
  ;[next[idx], next[j]] = [next[j], next[idx]]
  return next
}

export default function AdminReelsPage() {
  const [authed, setAuthed] = useState(sessionStorage.getItem('qmg_admin') === '1')
  const [askConfirm, confirmDialog] = useConfirm()
  const [reels, setReels] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  // null = not loaded yet, true = audit endpoint (tracking available),
  // false = public fallback (session expired, no tracking).
  const [auditLoaded, setAuditLoaded] = useState(null)

  useEffect(() => {
    if (!authed) return
    setLoading(true)
    loadList('/api/reels')
      .then(({ items, audit }) => {
        setReels(items)
        setAuditLoaded(audit)
        setError('')
      })
      .catch((err) => setError(`Không tải được dữ liệu: ${err.message}`))
      .finally(() => setLoading(false))
  }, [authed])

  function handleAuth() {
    sessionStorage.setItem('qmg_admin', '1')
    setAuthed(true)
  }

  async function persist(next) {
    setSaving(true)
    try {
      const saved = await saveList('/api/reels', next)
      setReels(saved)
      setError('')
    } catch (err) {
      setError(`Lưu thất bại: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  async function saveReel(form) {
    const title = String(form.title || '').trim()
    const reelUrl = String(form.reelUrl || '').trim()
    if (!title) return alert('Nhập tiêu đề reel')
    const reelId = reelIdFromUrl(reelUrl)
    if (!reelId) return alert('Link reel chưa đúng — dán link dạng facebook.com/reel/123... hoặc chỉ nhập mã số reel')
    const item = {
      ...form,
      id: form.id || reelId,
      title,
      views: String(form.views || '').trim(),
      reelUrl: `https://www.facebook.com/reel/${reelId}`,
    }
    const next = form.id
      ? reels.map((r) => (r.id === form.id ? item : r))
      : [...reels, item]
    if (!(await askConfirm({
      title: 'Lưu thay đổi?',
      message: `Lưu reel "${title}" lên website.`,
      confirmLabel: 'Lưu',
    }))) return
    setEditing(null)
    persist(next)
  }

  // Soft delete (12/2026): "deleting" only sets deactivated=true — the
  // reel stays in Firestore and in this list (dimmed, restorable).
  async function deleteReel(id) {
    const item = reels.find((r) => r.id === id)
    if (!item) return
    if (!(await askConfirm({
      title: 'Ẩn reel?',
      message: `"${item.title}" sẽ bị ẩn khỏi website (không bị xóa hẳn) và có thể hiện lại sau.`,
      confirmLabel: 'Ẩn',
      danger: true,
    }))) return
    persist(reels.map((r) => (r.id === id ? { ...r, deactivated: true } : r)))
  }

  async function restoreReel(id) {
    persist(reels.map((r) => (r.id === id ? { ...r, deactivated: false } : r)))
  }

  if (!authed) return <AdminLogin onAuth={handleAuth} />

  return (
    <AdminLayout>
      {confirmDialog}
      <div className="max-w-4xl mx-auto p-4 md:p-6">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3 mb-4">{error}</div>
        )}
        {saving && <p className="text-sm text-gray-400 mb-4">Đang lưu…</p>}
        {loading ? (
          <p className="text-gray-500 text-sm py-10 text-center">Đang tải…</p>
        ) : (
          <>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold text-gray-800">Reels trang chủ ({reels.length})</h2>
              <button
                onClick={() => setEditing({ ...EMPTY_REEL })}
                className="bg-primary text-white font-bold px-4 py-2 rounded-lg text-sm hover:bg-primary-dark transition-colors"
              >
                ＋ Thêm reel
              </button>
            </div>
            <p className="text-xs text-gray-400 mb-4">
              Các reel này hiện ở mục "Xem QMG trên Facebook" trên trang chủ, ngay trên phần đánh giá khách hàng.
              Thứ tự trong danh sách là thứ tự hiển thị trên web.
            </p>

            {editing && (
              <ReelForm initial={editing} onCancel={() => setEditing(null)} onSave={saveReel} />
            )}

            <div className="space-y-3">
              {reels.map((r, i) => (
                <div key={r.id} className={`bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex gap-4 items-start ${r.deactivated ? 'opacity-60' : ''}`}>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-gray-800 text-sm">
                      {r.title}{" "}
                      {r.deactivated && (
                        <span className="text-xs bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full align-middle">Đã ẩn</span>
                      )}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">{r.views ? `${r.views} · ` : ''}{r.reelUrl}</p>
                    <AuditLine item={r} auditLoaded={auditLoaded} />
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <button onClick={() => setEditing({ ...r })} className="text-xs font-bold text-primary border border-primary rounded px-2 py-1 hover:bg-primary-light">Sửa</button>
                    {r.deactivated ? (
                      <button onClick={() => restoreReel(r.id)} className="text-xs font-bold text-green-700 border border-green-200 rounded px-2 py-1 hover:bg-green-50">Hiện lại</button>
                    ) : (
                      <button onClick={() => deleteReel(r.id)} className="text-xs font-bold text-red-600 border border-red-200 rounded px-2 py-1 hover:bg-red-50">Ẩn</button>
                    )}
                    <div className="flex gap-1">
                      <button onClick={() => persist(moveItem(reels, i, -1))} disabled={i === 0} className="text-xs border rounded px-2 py-1 disabled:opacity-30">↑</button>
                      <button onClick={() => persist(moveItem(reels, i, 1))} disabled={i === reels.length - 1} className="text-xs border rounded px-2 py-1 disabled:opacity-30">↓</button>
                    </div>
                  </div>
                </div>
              ))}
              {!reels.length && <p className="text-sm text-gray-400 bg-white rounded-xl border p-4">Chưa có reel nào.</p>}
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  )
}

function ReelForm({ initial, onCancel, onSave }) {
  const [form, setForm] = useState(initial)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  return (
    <div className="bg-white rounded-xl border border-primary/30 shadow-sm p-4 mb-4">
      <h3 className="font-bold text-gray-800 mb-3">{form.id ? 'Sửa reel' : 'Thêm reel'}</h3>
      <label className="block text-xs font-bold text-gray-500 mb-1">Tiêu đề</label>
      <input value={form.title} onChange={(e) => set('title', e.target.value)}
        className="w-full border rounded-lg px-3 py-2 text-sm mb-3 outline-none focus:ring-2 focus:ring-primary" />
      <label className="block text-xs font-bold text-gray-500 mb-1">Link reel Facebook</label>
      <input value={form.reelUrl} onChange={(e) => set('reelUrl', e.target.value)} placeholder="https://www.facebook.com/reel/..."
        className="w-full border rounded-lg px-3 py-2 text-sm mb-3 outline-none focus:ring-2 focus:ring-primary" />
      <label className="block text-xs font-bold text-gray-500 mb-1">Lượt xem (vd "11K lượt xem", có thể để trống)</label>
      <input value={form.views} onChange={(e) => set('views', e.target.value)}
        className="w-full border rounded-lg px-3 py-2 text-sm mb-3 outline-none focus:ring-2 focus:ring-primary" />
      <div className="flex gap-2">
        <button onClick={() => onSave(form)} className="bg-primary text-white font-bold px-5 py-2 rounded-lg text-sm hover:bg-primary-dark">Lưu</button>
        <button onClick={onCancel} className="border font-bold px-5 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Hủy</button>
      </div>
    </div>
  )
}
