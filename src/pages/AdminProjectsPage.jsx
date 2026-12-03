import { useState, useEffect } from 'react'
import {
  API,
  AdminLogin,
  AdminLayout,
  ImagesUploader,
  adminHeaders,
  adminFetch,
  useConfirm,
  AuditLine,
} from '../components/AdminShared'
import { reelIdFromUrl, newContentId } from '../lib/siteContent'

const EMPTY_VIDEO = { id: '', title: '', date: '', reelUrl: '', desc: '' }
const EMPTY_PHOTO = { id: '', src: '', caption: '', date: '' }

async function loadList(endpoint) {
  // Prefer the audit endpoint (items WITH created/updated IP + time,
  // including deactivated ones); fall back to the public list when the
  // admin session expired, so the list still loads.
  // The audit route takes the Firestore collection name: 'project_photos'
  // (underscore), while the public endpoint is 'project-photos' (hyphen).
  // Without this mapping the audit call 404'd ('Unknown collection') and
  // Promise.all failed the whole page (12/2026).
  const auditPath = endpoint.replace(/^\/api\//, '/api/admin/audit/').replace('project-photos', 'project_photos')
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

export default function AdminProjectsPage() {
  const [authed, setAuthed] = useState(sessionStorage.getItem('qmg_admin') === '1')
  const [askConfirm, confirmDialog] = useConfirm()
  const [videos, setVideos] = useState([])
  const [photos, setPhotos] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [editingVideo, setEditingVideo] = useState(null)
  const [editingPhoto, setEditingPhoto] = useState(null)
  // null = not loaded yet, true = audit endpoint (tracking available),
  // false = public fallback (session expired, no tracking).
  const [auditLoaded, setAuditLoaded] = useState(null)

  useEffect(() => {
    if (!authed) return
    setLoading(true)
    Promise.all([loadList('/api/projects'), loadList('/api/project-photos')])
      .then(([{ items: v, audit: av }, { items: p, audit: ap }]) => {
        setVideos(v)
        setPhotos(p)
        setAuditLoaded(av && ap)
        setError('')
      })
      .catch((err) => setError(`Không tải được dữ liệu: ${err.message}`))
      .finally(() => setLoading(false))
  }, [authed])

  function handleAuth() {
    sessionStorage.setItem('qmg_admin', '1')
    setAuthed(true)
  }

  async function persistVideos(next) {
    setSaving(true)
    try {
      const saved = await saveList('/api/projects', next)
      setVideos(saved)
      setError('')
    } catch (err) {
      setError(`Lưu video thất bại: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  async function persistPhotos(next) {
    setSaving(true)
    try {
      const saved = await saveList('/api/project-photos', next)
      setPhotos(saved)
      setError('')
    } catch (err) {
      setError(`Lưu ảnh thất bại: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  async function saveVideo(form) {
    const title = String(form.title || '').trim()
    const reelUrl = String(form.reelUrl || '').trim()
    if (!title) return alert('Nhập tiêu đề công trình')
    const reelId = reelIdFromUrl(reelUrl)
    if (!reelId) return alert('Link reel chưa đúng — dán link dạng facebook.com/reel/123... hoặc chỉ nhập mã số reel')
    const item = {
      ...form,
      id: form.id || `proj-${reelId}`,
      title,
      date: String(form.date || '').trim(),
      reelUrl: `https://www.facebook.com/reel/${reelId}`,
      desc: String(form.desc || '').trim(),
    }
    const next = form.id
      ? videos.map((v) => (v.id === form.id ? item : v))
      : [...videos, item]
    if (!(await askConfirm({
      title: 'Lưu thay đổi?',
      message: `Lưu công trình "${title}" lên website.`,
      confirmLabel: 'Lưu',
    }))) return
    setEditingVideo(null)
    persistVideos(next)
  }

  // Soft delete (12/2026): "deleting" only sets deactivated=true — the
  // video stays in Firestore and in this list (dimmed, restorable).
  async function deleteVideo(id) {
    const item = videos.find((v) => v.id === id)
    if (!item) return
    if (!(await askConfirm({
      title: 'Ẩn công trình?',
      message: `"${item.title}" sẽ bị ẩn khỏi website (không bị xóa hẳn) và có thể hiện lại sau.`,
      confirmLabel: 'Ẩn',
      danger: true,
    }))) return
    persistVideos(videos.map((v) => (v.id === id ? { ...v, deactivated: true } : v)))
  }

  async function restoreVideo(id) {
    persistVideos(videos.map((v) => (v.id === id ? { ...v, deactivated: false } : v)))
  }

  async function savePhoto(form) {
    const src = String(form.src || '').trim()
    const caption = String(form.caption || '').trim()
    if (!src) return alert('Chọn hoặc dán ảnh trước')
    if (!caption) return alert('Nhập chú thích cho ảnh')
    const item = {
      ...form,
      id: form.id || newContentId('photo'),
      src,
      caption,
      date: String(form.date || '').trim(),
    }
    const next = form.id
      ? photos.map((p) => (p.id === form.id ? item : p))
      : [...photos, item]
    if (!(await askConfirm({
      title: 'Lưu thay đổi?',
      message: `Lưu ảnh "${caption}" lên website.`,
      confirmLabel: 'Lưu',
    }))) return
    setEditingPhoto(null)
    persistPhotos(next)
  }

  // Soft delete (12/2026): "deleting" only sets deactivated=true — the
  // photo stays in Firestore and in this list (dimmed, restorable).
  async function deletePhoto(id) {
    const item = photos.find((p) => p.id === id)
    if (!item) return
    if (!(await askConfirm({
      title: 'Ẩn ảnh?',
      message: `"${item.caption}" sẽ bị ẩn khỏi website (không bị xóa hẳn) và có thể hiện lại sau.`,
      confirmLabel: 'Ẩn',
      danger: true,
    }))) return
    persistPhotos(photos.map((p) => (p.id === id ? { ...p, deactivated: true } : p)))
  }

  async function restorePhoto(id) {
    persistPhotos(photos.map((p) => (p.id === id ? { ...p, deactivated: false } : p)))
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
            {/* ── Video công trình ── */}
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold text-gray-800">Video công trình ({videos.length})</h2>
              <button
                onClick={() => setEditingVideo({ ...EMPTY_VIDEO })}
                className="bg-primary text-white font-bold px-4 py-2 rounded-lg text-sm hover:bg-primary-dark transition-colors"
              >
                ＋ Thêm video
              </button>
            </div>
            <p className="text-xs text-gray-400 mb-4">
              Các video này hiện ở trang "Các công trình đã thi công". Thứ tự trong danh sách là thứ tự hiển thị trên web.
            </p>

            {editingVideo && (
              <VideoForm
                initial={editingVideo}
                onCancel={() => setEditingVideo(null)}
                onSave={saveVideo}
              />
            )}

            <div className="space-y-3 mb-10">
              {videos.map((v, i) => (
                <div key={v.id} className={`bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex gap-4 items-start ${v.deactivated ? 'opacity-60' : ''}`}>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-gray-800 text-sm">
                      {v.title}{" "}
                      {v.deactivated && (
                        <span className="text-xs bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full align-middle">Đã ẩn</span>
                      )}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">{v.date} · {v.reelUrl}</p>
                    <p className="text-xs text-gray-500 mt-1 line-clamp-2">{v.desc}</p>
                    <AuditLine item={v} auditLoaded={auditLoaded} />
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <button onClick={() => setEditingVideo({ ...v })} className="text-xs font-bold text-primary border border-primary rounded px-2 py-1 hover:bg-primary-light">Sửa</button>
                    {v.deactivated ? (
                      <button onClick={() => restoreVideo(v.id)} className="text-xs font-bold text-green-700 border border-green-200 rounded px-2 py-1 hover:bg-green-50">Hiện lại</button>
                    ) : (
                      <button onClick={() => deleteVideo(v.id)} className="text-xs font-bold text-red-600 border border-red-200 rounded px-2 py-1 hover:bg-red-50">Ẩn</button>
                    )}
                    <div className="flex gap-1">
                      <button onClick={() => persistVideos(moveItem(videos, i, -1))} disabled={i === 0} className="text-xs border rounded px-2 py-1 disabled:opacity-30">↑</button>
                      <button onClick={() => persistVideos(moveItem(videos, i, 1))} disabled={i === videos.length - 1} className="text-xs border rounded px-2 py-1 disabled:opacity-30">↓</button>
                    </div>
                  </div>
                </div>
              ))}
              {!videos.length && <p className="text-sm text-gray-400 bg-white rounded-xl border p-4">Chưa có video nào.</p>}
            </div>

            {/* ── Ảnh giao hàng & thi công ── */}
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold text-gray-800">Ảnh giao hàng & thi công ({photos.length})</h2>
              <button
                onClick={() => setEditingPhoto({ ...EMPTY_PHOTO })}
                className="bg-primary text-white font-bold px-4 py-2 rounded-lg text-sm hover:bg-primary-dark transition-colors"
              >
                ＋ Thêm ảnh
              </button>
            </div>
            <p className="text-xs text-gray-400 mb-4">
              Các ảnh này hiện ở mục "Giao hàng & thi công" trên trang công trình. Ảnh tải lên sẽ lưu trên Cloudinary.
            </p>

            {editingPhoto && (
              <PhotoForm
                initial={editingPhoto}
                onCancel={() => setEditingPhoto(null)}
                onSave={savePhoto}
              />
            )}

            <div className="space-y-3">
              {photos.map((p, i) => (
                <div key={p.id} className={`bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex gap-4 items-start ${p.deactivated ? 'opacity-60' : ''}`}>
                  <img src={p.src} alt={p.caption} className="w-20 h-20 object-cover rounded-lg shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-gray-800 text-sm">
                      {p.caption}{" "}
                      {p.deactivated && (
                        <span className="text-xs bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full align-middle">Đã ẩn</span>
                      )}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">{p.date}</p>
                    <p className="text-xs text-gray-400 truncate">{p.src}</p>
                    <AuditLine item={p} auditLoaded={auditLoaded} />
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <button onClick={() => setEditingPhoto({ ...p })} className="text-xs font-bold text-primary border border-primary rounded px-2 py-1 hover:bg-primary-light">Sửa</button>
                    {p.deactivated ? (
                      <button onClick={() => restorePhoto(p.id)} className="text-xs font-bold text-green-700 border border-green-200 rounded px-2 py-1 hover:bg-green-50">Hiện lại</button>
                    ) : (
                      <button onClick={() => deletePhoto(p.id)} className="text-xs font-bold text-red-600 border border-red-200 rounded px-2 py-1 hover:bg-red-50">Ẩn</button>
                    )}
                    <div className="flex gap-1">
                      <button onClick={() => persistPhotos(moveItem(photos, i, -1))} disabled={i === 0} className="text-xs border rounded px-2 py-1 disabled:opacity-30">↑</button>
                      <button onClick={() => persistPhotos(moveItem(photos, i, 1))} disabled={i === photos.length - 1} className="text-xs border rounded px-2 py-1 disabled:opacity-30">↓</button>
                    </div>
                  </div>
                </div>
              ))}
              {!photos.length && <p className="text-sm text-gray-400 bg-white rounded-xl border p-4">Chưa có ảnh nào.</p>}
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  )
}

function VideoForm({ initial, onCancel, onSave }) {
  const [form, setForm] = useState(initial)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  return (
    <div className="bg-white rounded-xl border border-primary/30 shadow-sm p-4 mb-4">
      <h3 className="font-bold text-gray-800 mb-3">{form.id ? 'Sửa video công trình' : 'Thêm video công trình'}</h3>
      <label className="block text-xs font-bold text-gray-500 mb-1">Tiêu đề</label>
      <input value={form.title} onChange={(e) => set('title', e.target.value)}
        className="w-full border rounded-lg px-3 py-2 text-sm mb-3 outline-none focus:ring-2 focus:ring-primary" />
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold text-gray-500 mb-1">Ngày (vd 12/09/2026)</label>
          <input value={form.date} onChange={(e) => set('date', e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm mb-3 outline-none focus:ring-2 focus:ring-primary" />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-500 mb-1">Link reel Facebook</label>
          <input value={form.reelUrl} onChange={(e) => set('reelUrl', e.target.value)} placeholder="https://www.facebook.com/reel/..."
            className="w-full border rounded-lg px-3 py-2 text-sm mb-3 outline-none focus:ring-2 focus:ring-primary" />
        </div>
      </div>
      <label className="block text-xs font-bold text-gray-500 mb-1">Mô tả ngắn</label>
      <textarea value={form.desc} onChange={(e) => set('desc', e.target.value)} rows={3}
        className="w-full border rounded-lg px-3 py-2 text-sm mb-3 outline-none focus:ring-2 focus:ring-primary" />
      <div className="flex gap-2">
        <button onClick={() => onSave(form)} className="bg-primary text-white font-bold px-5 py-2 rounded-lg text-sm hover:bg-primary-dark">Lưu</button>
        <button onClick={onCancel} className="border font-bold px-5 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Hủy</button>
      </div>
    </div>
  )
}

function PhotoForm({ initial, onCancel, onSave }) {
  const [form, setForm] = useState(initial)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  return (
    <div className="bg-white rounded-xl border border-primary/30 shadow-sm p-4 mb-4">
      <h3 className="font-bold text-gray-800 mb-3">{form.id ? 'Sửa ảnh' : 'Thêm ảnh'}</h3>
      <label className="block text-xs font-bold text-gray-500 mb-1">Ảnh</label>
      <div className="mb-3">
        <ImagesUploader value={form.src ? [form.src] : []} onChange={(imgs) => set('src', imgs[0] || '')} />
      </div>
      <label className="block text-xs font-bold text-gray-500 mb-1">Chú thích</label>
      <input value={form.caption} onChange={(e) => set('caption', e.target.value)}
        className="w-full border rounded-lg px-3 py-2 text-sm mb-3 outline-none focus:ring-2 focus:ring-primary" />
      <label className="block text-xs font-bold text-gray-500 mb-1">Ngày (vd 28/11/2026)</label>
      <input value={form.date} onChange={(e) => set('date', e.target.value)}
        className="w-full border rounded-lg px-3 py-2 text-sm mb-3 outline-none focus:ring-2 focus:ring-primary" />
      <div className="flex gap-2">
        <button onClick={() => onSave(form)} className="bg-primary text-white font-bold px-5 py-2 rounded-lg text-sm hover:bg-primary-dark">Lưu</button>
        <button onClick={onCancel} className="border font-bold px-5 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Hủy</button>
      </div>
    </div>
  )
}
