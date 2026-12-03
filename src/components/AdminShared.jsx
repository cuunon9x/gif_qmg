import { useState, useRef, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { showGlobalLoading, hideGlobalLoading } from './GlobalLoading'
import { useTurnstile } from '../hooks/useTurnstile'

export const API = import.meta.env.VITE_API_URL || 'https://api.dienmayqmg.com'

// Admin requests go through adminFetch so the session cookie is sent
// (cross-origin: admin UI on dienmayqmg.com, API on *.run.app). A 401 means
// the server session is gone (e.g. after a backend redeploy) - clear the
// local login flag and reload so the login form shows again.
let reloadingForAuth = false

// Message for the global loading overlay, by operation.
function loadingMessage(method, url) {
  if (url.includes('/api/upload')) return 'Đang tải ảnh lên...'
  if (method === 'PUT' || method === 'PATCH') return 'Đang lưu thay đổi...'
  if (method === 'POST') return url.includes('/admin/login') ? 'Đang đăng nhập...' : 'Đang xử lý...'
  if (method === 'DELETE') return 'Đang xóa...'
  return 'Đang tải dữ liệu...'
}

export async function adminFetch(url, options = {}) {
  // Every admin read/write/edit shows the full-screen loading overlay
  // (GlobalLoading) while the request is in flight.
  const method = (options.method || 'GET').toUpperCase()
  showGlobalLoading(loadingMessage(method, url))
  try {
    const res = await fetch(url, { ...options, credentials: 'include' })
    if (res.status === 401 && !reloadingForAuth) {
      reloadingForAuth = true
      sessionStorage.removeItem('qmg_admin')
      window.location.reload()
    }
    return res
  } finally {
    hideGlobalLoading()
  }
}

/* ── Confirm dialog (Xóa / Lưu trong admin) ── */
export function ConfirmDialog({ title, message, confirmLabel, danger, onConfirm, onCancel }) {
  useEffect(() => {
    function onKey(e) { if (e.key === 'Escape') onCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/50" onClick={onCancel} />
      <div className="relative bg-white rounded-2xl shadow-xl max-w-sm w-full p-6">
        <h3 className="text-lg font-bold text-gray-800">{title}</h3>
        {message && <p className="text-sm text-gray-600 mt-2 whitespace-pre-line">{message}</p>}
        <div className="flex justify-end gap-2 mt-6">
          <button onClick={onCancel} className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-bold text-gray-600 hover:bg-gray-50">
            Hủy
          </button>
          <button
            onClick={onConfirm}
            autoFocus
            className={`px-4 py-2 rounded-lg text-sm font-bold text-white ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-primary hover:bg-primary-dark'}`}
          >
            {confirmLabel || 'Xác nhận'}
          </button>
        </div>
      </div>
    </div>
  )
}

// useConfirm: const [askConfirm, confirmDialog] = useConfirm()
// await askConfirm({ title, message, confirmLabel, danger }) -> true/false.
// Render {confirmDialog} in every return path of the page.
export function useConfirm() {
  const [state, setState] = useState(null)
  const resolveRef = useRef(null)
  const ask = useCallback((opts) => new Promise((resolve) => {
    resolveRef.current = resolve
    setState(opts)
  }), [])
  const close = useCallback((result) => {
    const resolve = resolveRef.current
    resolveRef.current = null
    setState(null)
    if (resolve) resolve(result)
  }, [])
  const dialog = state ? (
    <ConfirmDialog
      title={state.title}
      message={state.message}
      confirmLabel={state.confirmLabel}
      danger={state.danger}
      onConfirm={() => close(true)}
      onCancel={() => close(false)}
    />
  ) : null
  return [ask, dialog]
}

export function adminHeaders(extra = {}) {
  return {
    ...extra,
  }
}

export async function checkApiHealth() {
  const res = await adminFetch(`${API}/api/health`)
  if (!res.ok) throw new Error(`Health check failed: HTTP ${res.status}`)
  const json = await res.json()
  if (!json?.ok) throw new Error('Health check response is not ok')
  return json
}

export function slugify(str) {
  return str.toLowerCase()
    .replace(/đ/g, 'd').replace(/Đ/g, 'd')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

// "03/12/2026 10:19" — local time, 24h. Null for missing/invalid input.
export function fmtAuditTime(iso) {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// Audit trail line for admin lists (12/2026): which machine IP created /
// edited this item, and when. Items created before tracking shipped have
// no record. auditLoaded: true = audit endpoint data, false = public
// fallback (session expired — tracking unavailable), null = still loading.
export function AuditLine({ item, auditLoaded }) {
  if (auditLoaded === false) {
    return <div className="text-[11px] text-amber-600 mt-1">Cần đăng nhập lại để xem lịch sử</div>
  }
  if (!auditLoaded) return null
  if (!item?.createdAt && !item?.updatedByIp) {
    return <div className="text-[11px] text-gray-400 mt-1">Chưa có lịch sử (tạo trước khi bật tracking)</div>
  }
  return (
    <div className="text-[11px] text-gray-400 mt-1 leading-relaxed">
      {item.createdAt ? (
        <div>
          Tạo: {fmtAuditTime(item.createdAt)}
          {item.createdByIp ? ` • IP ${item.createdByIp}` : ''}
        </div>
      ) : (
        <div>Tạo: — (trước khi bật tracking)</div>
      )}
      {item.updatedByIp && item.updatedAt && item.updatedAt !== item.createdAt && (
        <div>
          Sửa: {fmtAuditTime(item.updatedAt)}
          {item.updatedByIp ? ` • IP ${item.updatedByIp}` : ''}
        </div>
      )}
    </div>
  )
}

/* ── Login ── */
export function AdminLogin({ onAuth }) {
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)
  const { containerRef: turnstileRef, ensureToken: ensureTurnstileToken, enabled: turnstileEnabled, reset: resetTurnstile } = useTurnstile()
  async function submit(e) {
    e.preventDefault()
    if (loading) return
    setLoading(true)
    setErr('')
    // Turnstile (Cloudflare) bot check on admin login (12/2026) — same
    // widget as checkout/contact; the server rejects a missing/invalid
    // token with 403 before the password is even checked.
    const turnstileToken = await ensureTurnstileToken()
    if (turnstileEnabled && !turnstileToken) {
      setErr('Không thể xác minh bảo mật, vui lòng tải lại trang và thử lại.')
      setLoading(false)
      return
    }
    try {
      const res = await fetch(`${API}/api/admin/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pw, turnstileToken }),
      })
      if (res.ok) onAuth()
      else {
        if (res.status === 429) setErr('Đăng nhập sai quá nhiều lần, vui lòng thử lại sau ít phút.')
        else if (res.status === 403) setErr('Xác minh bảo mật thất bại, vui lòng thử lại.')
        else setErr('Mật khẩu không đúng')
        setPw('')
      }
    } catch {
      setErr('Không kết nối được máy chủ, vui lòng thử lại.')
    } finally {
      setLoading(false)
      // The submitted token is single-use: ask the widget for a fresh one
      // so a second login attempt does not reuse it (siteverify would
      // reject the duplicate with 403).
      resetTurnstile()
    }
  }
  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center">
      <form onSubmit={submit} className="bg-white rounded-2xl shadow-lg p-10 w-80">
        <div className="text-center mb-6">
          <div className="text-4xl mb-3">🔐</div>
          <h1 className="text-xl font-bold text-gray-800">QMG Admin</h1>
          <p className="text-gray-400 text-sm mt-1">Nhập mật khẩu để tiếp tục</p>
        </div>
        <input type="password" value={pw} onChange={e => { setPw(e.target.value); setErr('') }}
          placeholder="Mật khẩu" autoFocus
          className={`w-full border rounded-lg px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary mb-3 ${err ? 'border-red-400' : 'border-gray-300'}`} />
        {err && <p className="text-red-500 text-xs mb-3">{err}</p>}
        {turnstileEnabled && <div ref={turnstileRef} className="mb-3 flex justify-center" />}
        <button type="submit" disabled={loading} className="w-full bg-primary text-white font-bold py-2.5 rounded-lg hover:bg-primary-dark transition-colors disabled:opacity-60">
          {loading ? 'Đang đăng nhập...' : 'Đăng Nhập'}
        </button>
      </form>
    </div>
  )
}

/* ── Breadcrumb nav ── */
export function AdminNav({ title }) {
  return (
    <div className="bg-white border-b px-6 py-4 flex items-center justify-between mt-32">
      <div className="hidden md:flex items-center gap-2 text-sm">
        <Link to="/admin" className="font-bold text-primary hover:underline">QMG Admin</Link>
        <span className="text-gray-300 mx-1">/</span>
        <span className="font-semibold text-gray-700">{title}</span>
      </div>
      <Link to="/admin" className="text-sm px-3 py-1.5 rounded-lg border bg-primary border-gray-300 text-white transition-colors">
        ← Về trang Admin
      </Link>
    </div>
  )
}

/* ── Image uploader ── */
export function ImageUploader({ value, onChange }) {
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef()

  async function handleFile(e) {
    const file = e.target.files[0]
    if (!file) return
    setUploading(true)
    const fd = new FormData()
    fd.append('image', file)
    try {
      const res = await adminFetch(`${API}/api/upload`, { method: 'POST', headers: adminHeaders(), body: fd })
      const json = await res.json()
      if (json.url) onChange(json.url)
      else throw new Error(json.error)
    } catch (err) {
      alert(`Upload thất bại: ${err.message}\n\nKiểm tra server đang chạy: npm run server`)
    }
    setUploading(false)
  }

  return (
    <div className="space-y-2">
      <div onClick={() => fileRef.current.click()}
        className="relative w-full aspect-video rounded-xl border-2 border-dashed border-gray-300 flex items-center justify-center cursor-pointer overflow-hidden bg-gray-50 hover:border-primary transition-colors">
        {value
          ? <img src={value} alt="" className="w-full h-full object-cover" />
          : <div className="text-center text-gray-400 text-sm p-4"><div className="text-3xl mb-1">📷</div>Click để tải ảnh lên</div>}
        {uploading && (
          <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
            <span className="text-primary font-semibold text-sm">Đang tải...</span>
          </div>
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
      <input
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
        placeholder="Hoặc nhập URL ảnh" value={value} onChange={e => onChange(e.target.value)} />
    </div>
  )
}

/* ── Multi images uploader ── */
export function ImagesUploader({ value = [], onChange }) {
  const [uploading, setUploading] = useState(false)
  const [url, setUrl] = useState('')
  const fileRef = useRef()

  const images = Array.isArray(value) ? value.filter(Boolean) : []

  function setImages(next) {
    onChange(next.filter(Boolean))
  }

  async function uploadOne(file) {
    const fd = new FormData()
    fd.append('image', file)
    const res = await adminFetch(`${API}/api/upload`, { method: 'POST', headers: adminHeaders(), body: fd })
    const json = await res.json()
    if (!json.url) throw new Error(json.error || 'Upload failed')
    return json.url
  }

  async function handleFiles(e) {
    const files = Array.from(e.target.files || []).filter(Boolean)
    if (!files.length) return
    setUploading(true)
    try {
      const uploaded = []
      for (const f of files) {
        // sequential to avoid server overload
        // eslint-disable-next-line no-await-in-loop
        uploaded.push(await uploadOne(f))
      }
      setImages([...images, ...uploaded])
    } catch (err) {
      alert(`Upload thất bại: ${err.message}\n\nKiểm tra server đang chạy: npm run server`)
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  function addUrl() {
    const v = url.trim()
    if (!v) return
    setImages([...images, v])
    setUrl('')
  }

  function removeAt(idx) {
    setImages(images.filter((_, i) => i !== idx))
  }

  function move(idx, dir) {
    const next = [...images]
    const j = idx + dir
    if (j < 0 || j >= next.length) return
    ;[next[idx], next[j]] = [next[j], next[idx]]
    setImages(next)
  }

  function setPrimary(idx) {
    if (idx <= 0) return
    const next = [...images]
    const [picked] = next.splice(idx, 1)
    next.unshift(picked)
    setImages(next)
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="px-3 py-2 rounded-lg bg-primary text-white text-xs font-bold hover:bg-primary-dark transition-colors"
          disabled={uploading}
        >
          {uploading ? 'Đang tải...' : '+ Tải ảnh lên'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={handleFiles}
        />
        <div className="flex-1 min-w-[220px] flex items-center gap-2">
          <input
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
            placeholder="Dán URL ảnh rồi bấm Thêm"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addUrl()
              }
            }}
          />
          <button
            type="button"
            onClick={addUrl}
            className="px-3 py-2 rounded-lg border border-gray-300 text-xs font-bold hover:border-primary hover:text-primary transition-colors"
          >
            Thêm
          </button>
        </div>
      </div>

      {images.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 p-6 text-center text-gray-400 text-sm">
          Chưa có ảnh. Tải ảnh lên hoặc dán URL.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
          {images.map((src, i) => (
            <div key={`${src}-${i}`} className="rounded-xl border border-gray-200 bg-white overflow-hidden">
              <div className="relative aspect-video bg-gray-50">
                <img src={src} alt="" className="w-full h-full object-cover" />
                {i === 0 && (
                  <span className="absolute top-2 left-2 bg-primary text-white text-[10px] font-bold px-2 py-1 rounded-full shadow">
                    Ảnh chính
                  </span>
                )}
              </div>
              <div className="p-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-1 flex-wrap">
                  <button
                    type="button"
                    onClick={() => move(i, -1)}
                    className="px-2 py-1 text-[11px] border rounded hover:border-primary hover:text-primary transition-colors disabled:opacity-50 disabled:hover:border-gray-200 disabled:hover:text-gray-500"
                    disabled={i === 0}
                    title="Đưa lên"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => move(i, 1)}
                    className="px-2 py-1 text-[11px] border rounded hover:border-primary hover:text-primary transition-colors disabled:opacity-50 disabled:hover:border-gray-200 disabled:hover:text-gray-500"
                    disabled={i === images.length - 1}
                    title="Đưa xuống"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrimary(i)}
                    className="px-2 py-1 text-[11px] border rounded hover:border-primary hover:text-primary transition-colors disabled:opacity-50 disabled:hover:border-gray-200 disabled:hover:text-gray-500"
                    disabled={i === 0}
                    title="Đặt làm ảnh chính"
                  >
                    Ảnh chính
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => removeAt(i)}
                  className="px-2 py-1 text-[11px] border border-red-200 text-red-500 rounded hover:bg-red-50 transition-colors self-start sm:self-auto"
                  title="Xóa ảnh"
                >
                  Xóa
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── Multi videos uploader ── */
export function VideosUploader({ value = [], onChange }) {
  const [uploading, setUploading] = useState(false)
  const [url, setUrl] = useState('')
  const fileRef = useRef()

  const videos = Array.isArray(value) ? value.filter(Boolean) : []

  function setVideos(next) {
    onChange(next.filter(Boolean))
  }

  async function uploadOne(file) {
    const fd = new FormData()
    fd.append('video', file)
    const res = await adminFetch(`${API}/api/upload-video`, { method: 'POST', headers: adminHeaders(), body: fd })
    const json = await res.json()
    if (!json.url) throw new Error(json.error || 'Upload failed')
    return json.url
  }

  async function handleFiles(e) {
    const files = Array.from(e.target.files || []).filter(Boolean)
    if (!files.length) return
    setUploading(true)
    try {
      const uploaded = []
      for (const f of files) {
        // eslint-disable-next-line no-await-in-loop
        uploaded.push(await uploadOne(f))
      }
      setVideos([...videos, ...uploaded])
    } catch (err) {
      alert(`Upload video thất bại: ${err.message}\n\nKiểm tra server đang chạy: npm run server`)
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  function addUrl() {
    const v = url.trim()
    if (!v) return
    setVideos([...videos, v])
    setUrl('')
  }

  function removeAt(idx) {
    setVideos(videos.filter((_, i) => i !== idx))
  }

  function move(idx, dir) {
    const next = [...videos]
    const j = idx + dir
    if (j < 0 || j >= next.length) return
    ;[next[idx], next[j]] = [next[j], next[idx]]
    setVideos(next)
  }

  function setPrimary(idx) {
    if (idx <= 0) return
    const next = [...videos]
    const [picked] = next.splice(idx, 1)
    next.unshift(picked)
    setVideos(next)
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="px-3 py-2 rounded-lg bg-primary text-white text-xs font-bold hover:bg-primary-dark transition-colors"
          disabled={uploading}
        >
          {uploading ? 'Đang tải...' : '+ Tải video lên'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="video/*"
          multiple
          className="hidden"
          onChange={handleFiles}
        />
        <div className="flex-1 min-w-[220px] flex items-center gap-2">
          <input
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
            placeholder="Dán URL video rồi bấm Thêm"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addUrl()
              }
            }}
          />
          <button
            type="button"
            onClick={addUrl}
            className="px-3 py-2 rounded-lg border border-gray-300 text-xs font-bold hover:border-primary hover:text-primary transition-colors"
          >
            Thêm
          </button>
        </div>
      </div>

      {videos.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 p-6 text-center text-gray-400 text-sm">
          Chưa có video. Tải video lên hoặc dán URL.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
          {videos.map((src, i) => (
            <div key={`${src}-${i}`} className="rounded-xl border border-gray-200 bg-white overflow-hidden">
              <div className="relative aspect-video bg-gray-950">
                <video src={src} muted preload="metadata" className="w-full h-full object-cover" />
                {i === 0 && (
                  <span className="absolute top-2 left-2 bg-primary text-white text-[10px] font-bold px-2 py-1 rounded-full shadow">
                    Video chính
                  </span>
                )}
              </div>
              <div className="p-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-1 flex-wrap">
                  <button
                    type="button"
                    onClick={() => move(i, -1)}
                    className="px-2 py-1 text-[11px] border rounded hover:border-primary hover:text-primary transition-colors disabled:opacity-50 disabled:hover:border-gray-200 disabled:hover:text-gray-500"
                    disabled={i === 0}
                    title="Đưa lên"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => move(i, 1)}
                    className="px-2 py-1 text-[11px] border rounded hover:border-primary hover:text-primary transition-colors disabled:opacity-50 disabled:hover:border-gray-200 disabled:hover:text-gray-500"
                    disabled={i === videos.length - 1}
                    title="Đưa xuống"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrimary(i)}
                    className="px-2 py-1 text-[11px] border rounded hover:border-primary hover:text-primary transition-colors disabled:opacity-50 disabled:hover:border-gray-200 disabled:hover:text-gray-500"
                    disabled={i === 0}
                    title="Đặt làm video chính"
                  >
                    Video chính
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => removeAt(i)}
                  className="px-2 py-1 text-[11px] border border-red-200 text-red-500 rounded hover:bg-red-50 transition-colors self-start sm:self-auto"
                  title="Xóa video"
                >
                  Xóa
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
