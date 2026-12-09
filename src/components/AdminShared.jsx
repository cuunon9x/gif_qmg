import { useState, useRef, useEffect, useCallback } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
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

// Canonical product-slug shape: lowercase letters/digits, single '-'
// separators, no leading/trailing '-'. Underscores, spaces, slashes,
// uppercase and diacritics are all invalid.
export const VALID_PRODUCT_SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/
export function isValidProductSlug(slug) {
  return VALID_PRODUCT_SLUG_RE.test(String(slug || ''))
}
// Mirror of the backend rule (admin_qmg/index.js): keep a valid slug
// exactly as-is; otherwise (re)generate it from the product name. Falls
// back to 'san-pham-<id>' when the name yields nothing usable (empty id
// returns '' so the backend — which knows the real id — fills it in).
export function normalizeProductSlug(slug, name, id) {
  const raw = String(slug || '').trim()
  if (isValidProductSlug(raw)) return raw
  const base = slugify(String(name || ''))
  if (base) return base
  return id ? `san-pham-${id}` : ''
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

/* ── Admin shell (12/2026) ──
   Screenshot layout, QMG blue (#0057A8) instead of the reference purple:
   fixed left sidebar + sticky topbar + light content area. The storefront
   Navbar/Footer are hidden on /admin routes (App.jsx), so the admin is a
   clean full-screen app. Every admin page renders inside <AdminLayout>. */
function MenuIcon({ children, className = 'w-5 h-5 shrink-0' }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  )
}

const ADMIN_MENU = [
  { to: '/admin', label: 'Tổng quan', icon: (<MenuIcon><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></MenuIcon>) },
  { to: '/admin/products', label: 'Sản phẩm', icon: (<MenuIcon><path d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" /></MenuIcon>) },
  { to: '/admin/categories', label: 'Danh mục', icon: (<MenuIcon><path d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" /></MenuIcon>) },
  { to: '/admin/orders', label: 'Đơn hàng', icon: (<MenuIcon><circle cx="9" cy="20" r="1.5" /><circle cx="17" cy="20" r="1.5" /><path d="M3 4h2l2.5 11h10L20 8H7" /></MenuIcon>) },
  { to: '/admin/articles', label: 'Tin tức', icon: (<MenuIcon><path d="M6 2h9l5 5v13a2 2 0 01-2 2H6a2 2 0 01-2-2V4a2 2 0 012-2z" /><path d="M14 2v6h6M9 13h6M9 17h6" /></MenuIcon>) },
  { to: '/admin/reels', label: 'Reels', icon: (<MenuIcon><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M10 9.5l5 2.5-5 2.5v-5z" /></MenuIcon>) },
  { to: '/admin/projects', label: 'Công trình', icon: (<MenuIcon><path d="M4 21V5a2 2 0 012-2h8a2 2 0 012 2v16M16 8h3a1 1 0 011 1v12M2 21h20" /><path d="M8 7h2M8 11h2M8 15h2M12 7h2M12 11h2M12 15h2" /></MenuIcon>) },
  { to: '/admin/sale-banner', label: 'Banner sale', icon: (<MenuIcon><path d="M3 11V4a1 1 0 011-1h7l9 9-8 8-9-9z" /><circle cx="8" cy="8" r="1.5" /></MenuIcon>) },
]

export function AdminLayout({ children }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [navOpen, setNavOpen] = useState(false)
  const [q, setQ] = useState('')

  function isActive(to) {
    if (to === '/admin') return pathname === '/admin'
    return pathname === to || pathname.startsWith(to + '/')
  }

  function submitSearch(e) {
    e.preventDefault()
    const query = q.trim()
    setNavOpen(false)
    navigate(query ? `/admin/products?search=${encodeURIComponent(query)}` : '/admin/products')
  }

  // Back button (12/2026): one step back in history; if the admin was
  // opened directly (no previous page), go to the dashboard instead.
  function goBack() {
    if (window.history.state && typeof window.history.state.idx === 'number' && window.history.state.idx > 0) {
      navigate(-1)
    } else {
      navigate('/admin')
    }
  }

  async function handleLogout() {
    try {
      await adminFetch(`${API}/api/admin/logout`, { method: 'POST', headers: adminHeaders() })
    } catch { /* fall through — clear the local flag anyway */ }
    sessionStorage.removeItem('qmg_admin')
    window.location.href = '/admin'
  }

  const sidebar = (
    <>
      <Link to="/admin" onClick={() => setNavOpen(false)} className="flex items-center gap-3 px-5 pt-5 pb-4">
        <span className="w-10 h-10 rounded-xl bg-primary text-white font-bold text-sm flex items-center justify-center shrink-0">QMG</span>
        <span className="min-w-0">
          <span className="block font-bold text-gray-900 leading-tight">QMG Admin</span>
          <span className="block text-xs text-gray-400 truncate">dienmayqmg.com</span>
        </span>
      </Link>
      <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
        {ADMIN_MENU.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            onClick={() => setNavOpen(false)}
            className={`relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${isActive(item.to) ? 'bg-primary/10 text-primary font-bold' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'}`}
          >
            {isActive(item.to) && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary rounded-full" />}
            {item.icon}
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="p-3 border-t border-gray-100 space-y-1">
        <Link to="/" className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors">
          <MenuIcon><path d="M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10" /></MenuIcon>
          Xem cửa hàng
        </Link>
        <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-600 hover:bg-red-50 hover:text-red-600 transition-colors">
          <MenuIcon><path d="M15 12H4m0 0l4-4m-4 4l4 4M10 4H6a2 2 0 00-2 2v12a2 2 0 002 2h4" /></MenuIcon>
          Đăng xuất
        </button>
      </div>
    </>
  )

  return (
    <div className="min-h-screen bg-[#F6F8FB]">
      {/* Sidebar: fixed drawer on mobile, static column on desktop */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-gray-200 flex flex-col transition-transform duration-200 lg:translate-x-0 ${navOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        {sidebar}
      </aside>
      {navOpen && <div className="fixed inset-0 bg-black/40 z-30 lg:hidden" onClick={() => setNavOpen(false)} />}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 bg-white border-b border-gray-200 flex items-center gap-3 px-4 py-3">
          <button onClick={() => setNavOpen(true)} className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-gray-100" aria-label="Mở menu">
            <svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
          <button onClick={goBack} className="flex items-center gap-1.5 px-2 sm:px-3 py-2 -ml-1 rounded-lg text-sm font-semibold text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors" aria-label="Quay lại trang trước">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round"><path d="M15 6l-6 6 6 6" /></svg>
            <span className="hidden sm:inline">Quay lại</span>
          </button>
          <form onSubmit={submitSearch} className="hidden sm:flex items-center gap-2 flex-1 max-w-md">
            <div className="relative flex-1">
              <svg className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tìm sản phẩm..."
                className="w-full border border-gray-200 rounded-lg pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary bg-gray-50"
              />
            </div>
          </form>
          <div className="flex-1 sm:hidden" />
          <div className="flex items-center gap-2 ml-auto">
            <span className="w-9 h-9 rounded-full bg-primary text-white text-sm font-bold flex items-center justify-center">Q</span>
            <span className="hidden md:block text-sm font-semibold text-gray-800">Admin QMG</span>
          </div>
        </header>
        <main>{children}</main>
      </div>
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
