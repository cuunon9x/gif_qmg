import { useState, useEffect } from 'react'
import {
  API,
  AdminLogin,
  AdminLayout,
  ImagesUploader,
  adminHeaders,
  adminFetch,
  useConfirm,
  slugify,
  AuditLine,
} from '../components/AdminShared'
import { ARTICLE_CATEGORIES } from '../lib/articles'

const EMPTY_ARTICLE = {
  id: '',
  slug: '',
  title: '',
  category: '',
  date: '',
  excerpt: '',
  image: '',
  body: '',
}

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

export default function AdminArticlesPage() {
  const [authed, setAuthed] = useState(sessionStorage.getItem('qmg_admin') === '1')
  const [askConfirm, confirmDialog] = useConfirm()
  const [articles, setArticles] = useState([])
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
    loadList('/api/articles')
      .then(({ items, audit }) => {
        setArticles(items)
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
      const saved = await saveList('/api/articles', next)
      setArticles(saved)
      setError('')
    } catch (err) {
      setError(`Lưu thất bại: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  async function saveArticle(form) {
    const title = String(form.title || '').trim()
    const slug = slugify(String(form.slug || form.title || ''))
    const body = String(form.body || '').trim()
    if (!title) return alert('Nhập tiêu đề bài viết')
    if (!slug) return alert('Không tạo được đường dẫn (slug) từ tiêu đề')
    if (!body) return alert('Nhập nội dung bài viết')
    const item = {
      ...form,
      id: form.id || slug,
      slug,
      title,
      category: String(form.category || '').trim() || 'Tin Tức',
      date: String(form.date || '').trim(),
      excerpt: String(form.excerpt || '').trim(),
      image: String(form.image || '').trim(),
      body,
    }
    const next = form.id
      ? articles.map((a) => (a.id === form.id ? item : a))
      : [...articles, item]
    if (!(await askConfirm({
      title: 'Lưu thay đổi?',
      message: `Lưu bài viết "${title}" lên website.`,
      confirmLabel: 'Lưu',
    }))) return
    setEditing(null)
    persist(next)
  }

  // Soft delete (12/2026): "deleting" only sets deactivated=true — the
  // article stays in Firestore and in this list (dimmed, restorable).
  async function deleteArticle(id) {
    const item = articles.find((a) => a.id === id)
    if (!item) return
    if (!(await askConfirm({
      title: 'Ẩn bài viết?',
      message: `"${item.title}" sẽ bị ẩn khỏi website (không bị xóa hẳn) và có thể hiện lại sau.`,
      confirmLabel: 'Ẩn',
      danger: true,
    }))) return
    persist(articles.map((a) => (a.id === id ? { ...a, deactivated: true } : a)))
  }

  async function restoreArticle(id) {
    persist(articles.map((a) => (a.id === id ? { ...a, deactivated: false } : a)))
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
              <h2 className="text-lg font-bold text-gray-800">Bài viết ({articles.length})</h2>
              <button
                onClick={() => setEditing({ ...EMPTY_ARTICLE })}
                className="bg-primary text-white font-bold px-4 py-2 rounded-lg text-sm hover:bg-primary-dark transition-colors"
              >
                ＋ Thêm bài viết
              </button>
            </div>
            <p className="text-xs text-gray-400 mb-4">
              Các bài viết hiện ở trang Tin tức và mục "Kiến Thức HVAC & Điện Lạnh" trên trang chủ.
              Thứ tự trong danh sách là thứ tự hiển thị trên web. Sửa xong, web đổi ngay khi tải lại trang.
            </p>

            {editing && (
              <ArticleForm initial={editing} onCancel={() => setEditing(null)} onSave={saveArticle} />
            )}

            <div className="space-y-3">
              {articles.map((a, i) => (
                <div key={a.id} className={`bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex gap-4 items-start ${a.deactivated ? 'opacity-60' : ''}`}>
                  {a.image && (
                    <img src={a.image} alt={a.title} className="w-20 h-20 object-cover rounded-lg shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-gray-800 text-sm">
                      {a.title}{" "}
                      {a.deactivated && (
                        <span className="text-xs bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full align-middle">Đã ẩn</span>
                      )}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">{a.category} · {a.date} · /tin-tuc/{a.slug}</p>
                    <p className="text-xs text-gray-500 mt-1 line-clamp-2">{a.excerpt}</p>
                    <AuditLine item={a} auditLoaded={auditLoaded} />
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <button onClick={() => setEditing({ ...a })} className="text-xs font-bold text-primary border border-primary rounded px-2 py-1 hover:bg-primary-light">Sửa</button>
                    {a.deactivated ? (
                      <button onClick={() => restoreArticle(a.id)} className="text-xs font-bold text-green-700 border border-green-200 rounded px-2 py-1 hover:bg-green-50">Hiện lại</button>
                    ) : (
                      <button onClick={() => deleteArticle(a.id)} className="text-xs font-bold text-red-600 border border-red-200 rounded px-2 py-1 hover:bg-red-50">Ẩn</button>
                    )}
                    <div className="flex gap-1">
                      <button onClick={() => persist(moveItem(articles, i, -1))} disabled={i === 0} className="text-xs border rounded px-2 py-1 disabled:opacity-30">↑</button>
                      <button onClick={() => persist(moveItem(articles, i, 1))} disabled={i === articles.length - 1} className="text-xs border rounded px-2 py-1 disabled:opacity-30">↓</button>
                    </div>
                  </div>
                </div>
              ))}
              {!articles.length && <p className="text-sm text-gray-400 bg-white rounded-xl border p-4">Chưa có bài viết nào.</p>}
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  )
}

function ArticleForm({ initial, onCancel, onSave }) {
  const [form, setForm] = useState(initial)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  return (
    <div className="bg-white rounded-xl border border-primary/30 shadow-sm p-4 mb-4">
      <h3 className="font-bold text-gray-800 mb-3">{form.id ? 'Sửa bài viết' : 'Thêm bài viết'}</h3>
      <label className="block text-xs font-bold text-gray-500 mb-1">Tiêu đề</label>
      <input value={form.title} onChange={(e) => { set('title', e.target.value); if (!form.id) set('slug', slugify(e.target.value)) }}
        className="w-full border rounded-lg px-3 py-2 text-sm mb-3 outline-none focus:ring-2 focus:ring-primary" />
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold text-gray-500 mb-1">Đường dẫn (slug)</label>
          <input value={form.slug} onChange={(e) => set('slug', e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm mb-3 outline-none focus:ring-2 focus:ring-primary" />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-500 mb-1">Chuyên mục</label>
          <input value={form.category} onChange={(e) => set('category', e.target.value)} list="article-cats" placeholder="vd: Bảo Trì"
            className="w-full border rounded-lg px-3 py-2 text-sm mb-3 outline-none focus:ring-2 focus:ring-primary" />
          <datalist id="article-cats">
            {ARTICLE_CATEGORIES.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold text-gray-500 mb-1">Ngày đăng (vd 20/07/2026)</label>
          <input value={form.date} onChange={(e) => set('date', e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm mb-3 outline-none focus:ring-2 focus:ring-primary" />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-500 mb-1">Mô tả ngắn (hiện ở thẻ bài viết)</label>
          <input value={form.excerpt} onChange={(e) => set('excerpt', e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm mb-3 outline-none focus:ring-2 focus:ring-primary" />
        </div>
      </div>
      <label className="block text-xs font-bold text-gray-500 mb-1">Ảnh bìa</label>
      <div className="mb-3">
        <ImagesUploader value={form.image ? [form.image] : []} onChange={(imgs) => set('image', imgs[0] || '')} />
      </div>
      <label className="block text-xs font-bold text-gray-500 mb-1">Nội dung bài viết</label>
      <p className="text-xs text-gray-400 mb-1">
        Mỗi đoạn một dòng, cách nhau bằng dòng trống. Ghi <code>## </code> ở đầu dòng để làm tiêu đề mục,
        ghi <code>- </code> ở đầu dòng để làm gạch đầu dòng.
      </p>
      <textarea value={form.body} onChange={(e) => set('body', e.target.value)} rows={18}
        className="w-full border rounded-lg px-3 py-2 text-sm mb-3 outline-none focus:ring-2 focus:ring-primary font-mono" />
      <div className="flex gap-2">
        <button onClick={() => onSave(form)} className="bg-primary text-white font-bold px-5 py-2 rounded-lg text-sm hover:bg-primary-dark">Lưu</button>
        <button onClick={onCancel} className="border font-bold px-5 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Hủy</button>
      </div>
    </div>
  )
}
