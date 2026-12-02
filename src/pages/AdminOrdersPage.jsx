import { useState, useEffect, useMemo } from 'react'
import { API, AdminLogin, AdminNav, adminHeaders, adminFetch, checkApiHealth, useConfirm } from '../components/AdminShared'
import { formatVND } from '../lib/price'
import { shippingInfo } from '../lib/shipping'

const STATUS_LABELS = { new: 'Mới', confirmed: 'Đã xác nhận', shipping: 'Đang giao', delivered: 'Đã giao', cancelled: 'Đã hủy' }
const STATUS_TABS = [
  { slug: 'all', label: 'Tất cả' },
  { slug: 'new', label: 'Mới' },
  { slug: 'confirmed', label: 'Đã xác nhận' },
  { slug: 'shipping', label: 'Đang giao' },
  { slug: 'delivered', label: 'Đã giao' },
  { slug: 'cancelled', label: 'Đã hủy' },
]
const STATUS_COLORS = {
  new: 'bg-amber-100 text-amber-700',
  confirmed: 'bg-blue-100 text-blue-700',
  shipping: 'bg-purple-100 text-purple-700',
  delivered: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-600',
}
const FLOW = ['new', 'confirmed', 'shipping', 'delivered']

function norm(s) {
  return String(s ?? '').toLowerCase().replace(/đ/g, 'd').replace(/Đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

function formatDate(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function AdminOrdersPage() {
  const [authed, setAuthed] = useState(sessionStorage.getItem('qmg_admin') === '1')
  const [askConfirm, confirmDialog] = useConfirm()
  const [orders, setOrders] = useState([])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')
  const [visibleCount, setVisibleCount] = useState(20)
  const [selected, setSelected] = useState(null)
  const [updating, setUpdating] = useState(false)

  // Order detail always opens at the top (12/2026): list <-> detail is a
  // state change on the same route, so the router's ScrollToTop does not
  // run and the detail would open at the list's scroll position.
  useEffect(() => {
    if (selected) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [selected])

  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput.trim()); setVisibleCount(20) }, 300)
    return () => clearTimeout(t)
  }, [searchInput])

  useEffect(() => { if (authed) { loadOrders(); loadProducts() } }, [authed])

  async function loadOrders() {
    setLoading(true)
    setError('')
    try {
      await checkApiHealth()
      const res = await adminFetch(`${API}/api/orders`, { headers: adminHeaders() })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setOrders(Array.isArray(data) ? data : [])
    } catch {
      setError('Không tải được danh sách đơn hàng. Kiểm tra server đang chạy.')
    }
    setLoading(false)
  }

  async function loadProducts() {
    try {
      const res = await adminFetch(`${API}/api/products`, { headers: adminHeaders() })
      if (!res.ok) return
      const data = await res.json()
      setProducts(Array.isArray(data) ? data : (Array.isArray(data.items) ? data.items : []))
    } catch { /* catalog is only a fallback for old orders */ }
  }

  const catalogBySlug = useMemo(() => {
    const map = new Map()
    for (const p of products) if (p?.slug) map.set(p.slug, p)
    return map
  }, [products])

  function linePrice(item) {
    const snapshot = Number(item?.priceNum) || 0
    if (snapshot > 0) return { price: snapshot, fromSnapshot: true }
    const product = catalogBySlug.get(item?.slug)
    const variant = Array.isArray(product?.variants) ? product.variants.find((v) => v?.id === item?.variantId) : null
    const current = Number(variant?.priceNum) || Number(product?.priceNum) || 0
    return { price: current, fromSnapshot: false }
  }

  function lineName(item) {
    return item?.name || catalogBySlug.get(item?.slug)?.name || item?.slug || '—'
  }

  function lineVariantLabel(item) {
    if (item?.variantLabel) return item.variantLabel
    const product = catalogBySlug.get(item?.slug)
    const variant = Array.isArray(product?.variants) ? product.variants.find((v) => v?.id === item?.variantId) : null
    return variant?.label || ''
  }

  function orderTotal(order) {
    const items = Array.isArray(order?.data?.items) ? order.data.items : []
    let total = 0
    let usesCurrentPrice = false
    for (const item of items) {
      const { price, fromSnapshot } = linePrice(item)
      if (!fromSnapshot) usesCurrentPrice = true
      total += price * Math.max(1, Math.floor(Number(item?.qty) || 1))
    }
    return { total, usesCurrentPrice }
  }
  const counts = useMemo(() => {
    const c = { all: orders.length, new: 0, confirmed: 0, shipping: 0, delivered: 0, cancelled: 0 }
    for (const o of orders) if (c[o?.status] !== undefined) c[o.status] += 1
    return c
  }, [orders])

  const filtered = useMemo(() => {
    const q = norm(search)
    return orders.filter((o) => {
      if (filterStatus !== 'all' && o?.status !== filterStatus) return false
      if (!q) return true
      const form = o?.data?.form || {}
      const haystack = norm([o?.id, form.name, form.phone, form.email].filter(Boolean).join(' '))
      return haystack.includes(q)
    })
  }, [orders, search, filterStatus])

  const visible = filtered.slice(0, visibleCount)

  async function handleStatus(order, nextStatus) {
    if (!order) return
    if (nextStatus === 'cancelled') {
      if (!(await askConfirm({
        title: 'Hủy đơn hàng?',
        message: 'Đơn hàng sẽ chuyển sang trạng thái Đã hủy.',
        confirmLabel: 'Hủy đơn',
        danger: true,
      }))) return
    }
    setUpdating(true)
    try {
      const res = await adminFetch(`${API}/api/orders/${order.id}`, {
        method: 'PATCH',
        headers: adminHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ status: nextStatus }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const updated = await res.json()
      setOrders((list) => list.map((o) => (o.id === updated.id ? updated : o)))
      setSelected((cur) => (cur && cur.id === updated.id ? updated : cur))
    } catch {
      alert('Cập nhật trạng thái thất bại – kiểm tra server')
    }
    setUpdating(false)
  }

  function handleAuth() { sessionStorage.setItem('qmg_admin', '1'); setAuthed(true) }

  if (!authed) return <AdminLogin onAuth={handleAuth} />

  if (selected) {
    const form = selected.data?.form || {}
    const items = Array.isArray(selected.data?.items) ? selected.data.items : []
    const { total, usesCurrentPrice } = orderTotal(selected)
    const flowIndex = FLOW.indexOf(selected.status)
    return (
      <div className="min-h-screen bg-gray-50">
        <AdminNav title="📋 Đơn Hàng" />
        {confirmDialog}
        <div className="max-w-4xl mx-auto p-6 mt-3">
          <button onClick={() => setSelected(null)} className="text-sm text-primary font-semibold hover:underline mb-4">← Quay lại danh sách</button>
          <div className="bg-white rounded-2xl shadow-sm p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-gray-800">Đơn hàng #{String(selected.id || '').slice(0, 8)}</h1>
                <p className="text-sm text-gray-400 mt-1">{formatDate(selected.created_at)} • Mã đầy đủ: {selected.id}</p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <span className={`px-3 py-1 rounded-full text-xs font-bold ${STATUS_COLORS[selected.status] || 'bg-gray-100 text-gray-600'}`}>{STATUS_LABELS[selected.status] || selected.status}</span>
                <span className="text-xs text-gray-500">Email: {selected.email_status}</span>
              </div>
            </div>
            <div>
              <h2 className="font-bold text-gray-700 mb-3">Thông tin khách hàng</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <p><span className="text-gray-400">Tên: </span><span className="font-medium">{form.name || '—'}</span></p>
                <p><span className="text-gray-400">Điện thoại: </span><span className="font-medium">{form.phone || '—'}</span></p>
                <p><span className="text-gray-400">Email: </span><span className="font-medium">{form.email || '—'}</span></p>
                <p><span className="text-gray-400">Công ty: </span><span className="font-medium">{form.company || '—'}</span></p>
                <p className="sm:col-span-2"><span className="text-gray-400">Địa chỉ: </span><span className="font-medium">{form.address || '—'}</span></p>
                {(() => {
                  const ship = selected.shipping
                  const province = ship?.province || form.province || ''
                  if (!province && !ship) return null
                  const freeShip = ship ? ship.freeShip === true : shippingInfo(province).freeShip
                  return (
                    <p><span className="text-gray-400">Vận chuyển: </span><span className="font-medium">{freeShip ? 'Miễn phí (TP.HCM)' : 'Báo sau – phí theo đơn vị giao hàng'}{province ? ` • ${province}` : ''}</span></p>
                  )
                })()}
                {form.note ? <p className="sm:col-span-2"><span className="text-gray-400">Ghi chú: </span><span className="font-medium">{form.note}</span></p> : null}
              </div>
            </div>
            <div>
              <h2 className="font-bold text-gray-700 mb-3">Sản phẩm</h2>
              {items.length === 0 ? (
                <p className="text-sm text-gray-400">Không có sản phẩm trong đơn hàng.</p>
              ) : (
                <div className="overflow-auto">
                  <table className="w-full text-sm min-w-[520px]">
                    <thead className="bg-gray-50 border-b">
                      <tr>
                        <th className="text-left px-3 py-2 font-semibold text-gray-600">Sản phẩm</th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-600">Biến thể</th>
                        <th className="text-center px-3 py-2 font-semibold text-gray-600">SL</th>
                        <th className="text-right px-3 py-2 font-semibold text-gray-600">Đơn giá</th>
                        <th className="text-right px-3 py-2 font-semibold text-gray-600">Thành tiền</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item, i) => {
                        const { price, fromSnapshot } = linePrice(item)
                        const qty = Math.max(1, Math.floor(Number(item?.qty) || 1))
                        return (
                          <tr key={`${item?.slug}-${i}`} className="border-b last:border-0">
                            <td className="px-3 py-2 font-medium text-gray-800">{lineName(item)}</td>
                            <td className="px-3 py-2 text-gray-500">{lineVariantLabel(item) || '—'}</td>
                            <td className="px-3 py-2 text-center">{qty}</td>
                            <td className="px-3 py-2 text-right">{formatVND(price) || 'Liên hệ'}{!fromSnapshot && price > 0 ? ' (giá hiện tại)' : ''}</td>
                            <td className="px-3 py-2 text-right font-semibold text-primary">{formatVND(price * qty) || 'Liên hệ'}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="flex items-center justify-between pt-4 mt-2 border-t">
                <span className="font-bold text-gray-700">Tổng tiền</span>
                <span className="text-lg font-bold text-primary">{formatVND(total) || 'Liên hệ'}{usesCurrentPrice ? ' (giá hiện tại)' : ''}</span>
              </div>
              {usesCurrentPrice ? <p className="text-xs text-gray-400 mt-1">Một số dòng không có giá tại thời điểm đặt hàng nên đang dùng giá hiện tại trong danh mục.</p> : null}
            </div>
            <div className="flex flex-wrap gap-2 pt-2 border-t">
              <button disabled={updating || selected.status === 'cancelled' || flowIndex >= 1} onClick={() => handleStatus(selected, 'confirmed')} className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-bold hover:bg-primary-dark disabled:opacity-50">Xác nhận</button>
              <button disabled={updating || selected.status === 'cancelled' || flowIndex >= 2} onClick={() => handleStatus(selected, 'shipping')} className="px-4 py-2 rounded-lg bg-purple-600 text-white text-sm font-bold hover:bg-purple-700 disabled:opacity-50">Giao hàng</button>
              <button disabled={updating || selected.status === 'cancelled' || flowIndex >= 3} onClick={() => handleStatus(selected, 'delivered')} className="px-4 py-2 rounded-lg bg-green-600 text-white text-sm font-bold hover:bg-green-700 disabled:opacity-50">Đã giao</button>
              {selected.status !== 'cancelled' ? <button disabled={updating} onClick={() => handleStatus(selected, 'cancelled')} className="px-4 py-2 rounded-lg border border-red-300 text-red-600 text-sm font-bold hover:bg-red-50 disabled:opacity-50">Hủy đơn</button> : null}
            </div>
          </div>
        </div>
      </div>
    )
  }
  return (
    <div className="min-h-screen bg-gray-50">
      <AdminNav title="📋 Đơn Hàng" />
      {confirmDialog}
      <div className="max-w-6xl mx-auto p-6 mt-3">
        <div className="flex items-center justify-between mb-5 mt-3 flex-wrap gap-3">
          <div className="flex gap-2 flex-wrap">
            {STATUS_TABS.map((t) => (
              <button
                key={t.slug}
                onClick={() => { setFilterStatus(t.slug); setVisibleCount(20) }}
                className={`px-4 py-1.5 rounded-full text-sm font-semibold border transition-colors ${filterStatus === t.slug ? 'bg-primary text-white border-primary' : 'border-gray-300 text-gray-600 hover:border-primary hover:text-primary'}`}
              >
                {t.label} ({counts[t.slug] ?? 0})
              </button>
            ))}
          </div>
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo mã đơn, tên, số điện thoại..."
            className="w-64 max-w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        {loading ? (
          <div className="text-center py-20 text-gray-400">
            <div className="text-3xl mb-3">⏳</div>
            <p>Đang tải... (đảm bảo server đang chạy)</p>
          </div>
        ) : error ? (
          <div className="bg-white rounded-2xl shadow-sm p-8 text-center text-red-500 text-sm">{error}</div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm p-8 text-center text-gray-400">Chưa có đơn hàng</div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3 bg-gray-50/70">
              <p className="text-sm text-gray-500">{filtered.length} đơn hàng • Hiển thị {Math.min(visibleCount, filtered.length)}/{filtered.length}</p>
            </div>
            <div className="overflow-auto">
              <table className="w-full text-sm min-w-[760px]">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Mã đơn</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Ngày</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Khách hàng</th>
                    <th className="text-center px-4 py-3 font-semibold text-gray-600">Sản phẩm</th>
                    <th className="text-right px-4 py-3 font-semibold text-gray-600">Tổng tiền</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Trạng thái</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Email</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((order) => {
                    const form = order?.data?.form || {}
                    const items = Array.isArray(order?.data?.items) ? order.data.items : []
                    const { total, usesCurrentPrice } = orderTotal(order)
                    return (
                      <tr key={order.id} onClick={() => setSelected(order)} className="border-b last:border-0 hover:bg-gray-50 cursor-pointer">
                        <td className="px-4 py-3 font-mono font-semibold text-gray-800">#{String(order.id || '').slice(0, 8)}</td>
                        <td className="px-4 py-3 text-gray-500">{formatDate(order.created_at)}</td>
                        <td className="px-4 py-3"><div className="font-medium text-gray-800">{form.name || '—'}</div><div className="text-xs text-gray-400">{form.phone || ''}</div></td>
                        <td className="px-4 py-3 text-center">{items.length} sản phẩm</td>
                        <td className="px-4 py-3 text-right font-semibold text-primary">{formatVND(total) || 'Liên hệ'}{usesCurrentPrice ? ' (giá hiện tại)' : ''}</td>
                        <td className="px-4 py-3"><span className={`px-2 py-1 rounded-full text-xs font-bold ${STATUS_COLORS[order.status] || 'bg-gray-100 text-gray-600'}`}>{STATUS_LABELS[order.status] || order.status}</span></td>
                        <td className="px-4 py-3 text-xs text-gray-500">{order.email_status}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {filtered.length > visible.length ? (
              <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-center bg-white">
                <button onClick={() => setVisibleCount((v) => v + 20)} className="px-4 py-2 text-sm font-semibold border border-gray-300 rounded-md hover:border-primary hover:text-primary transition-colors">Xem thêm ({filtered.length - visible.length} đơn hàng)</button>
              </div>
            ) : filtered.length > 20 ? (
              <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-center bg-white">
                <button onClick={() => setVisibleCount(20)} className="px-4 py-2 text-sm font-semibold border border-gray-300 rounded-md hover:border-primary hover:text-primary transition-colors">Thu gọn</button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}