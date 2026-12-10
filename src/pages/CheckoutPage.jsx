import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import useInView from '../hooks/useInView'
import { submitCheckout } from '../lib/resend'
import { displayPrice } from '../lib/price'
import { PROVINCES, shippingInfo } from '../lib/shipping'
import { trackBeginCheckout, trackPurchase } from '../lib/analytics'
import { useTurnstile } from '../hooks/useTurnstile'
import UiIcon from '../components/UiIcon'
import { cloudinaryOptimized } from '../lib/cloudinary'

export default function CheckoutPage() {
  const { items, totalQty, totalPrice, formatVND, clear } = useCart()
  const navigate = useNavigate()
  const [form, setForm] = useState({ deliveryMethod: 'delivery', name: '', phone: '', email: '', company: '', address: '', province: '', note: '' })
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [ref, inView] = useInView()
  const { containerRef: turnstileRef, ensureToken: ensureTurnstileToken, enabled: turnstileEnabled, reset: resetTurnstile } = useTurnstile()
  const ship = shippingInfo(form.province)
  const isPickup = form.deliveryMethod === 'pickup'

  useEffect(() => { window.scrollTo(0, 0) }, [])

  const beganRef = useRef(false)
  useEffect(() => {
    if (!beganRef.current && items.length > 0) {
      beganRef.current = true
      trackBeginCheckout(items)
    }
  }, [items])

  useEffect(() => {
    if (!done && items.length === 0) navigate('/', { replace: true })
  }, [items, done, navigate])

  const handleChange = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }))

  const handleSubmit = async e => {
    e.preventDefault()
    setLoading(true)

    const turnstileToken = await ensureTurnstileToken()
    if (turnstileEnabled && !turnstileToken) {
      setLoading(false)
      alert('Không xác minh được bạn là người thật, vui lòng tải lại trang và thử lại.')
      return
    }

    try {
      const result = await submitCheckout({
        turnstileToken,
        form,
        items: items.map((i) => ({
          slug: i.slug,
          variantId: i.variantId || '',
          qty: i.qty,
        })),
      })
      trackPurchase({ transactionId: result?.orderId, items, value: totalPrice })
      clear()
      setDone(true)
    } finally {
      setLoading(false)
      resetTurnstile()
    }
  }

  if (done) {
    return (
      <main className="pt-20 min-h-screen flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <div className="mb-5 text-green-500"><UiIcon name="check-circle" className="h-16 w-16" /></div>
          <h1 className="text-2xl font-extrabold text-gray-800 mb-3">Đặt hàng thành công!</h1>
          <p className="text-gray-500 text-sm leading-relaxed mb-2">
            Xin chào Quý khách <UiIcon name="hand" className="h-4 w-4" /> QMG đã nhận được thông tin của bạn.
          </p>
          <p className="text-gray-500 text-sm leading-relaxed mb-6">
            Đội ngũ tư vấn sẽ liên hệ trong 5–15 phút để xác nhận đơn hàng, tư vấn lắp đặt và giao hàng. Cảm ơn bạn đã quan tâm đến QMG!
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/"
              className="bg-primary text-white font-bold px-7 py-3 rounded-full hover:bg-primary-dark transition-colors text-sm">
              Về trang chủ
            </Link>
            <a href="tel:0938777888"
              className="border border-primary text-primary font-semibold px-7 py-3 rounded-full hover:bg-primary-light transition-colors text-sm">
              Gọi ngay
            </a>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="pt-20 min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-10">
        <h1 className="text-2xl font-extrabold text-gray-800 mb-8">Xác nhận đơn hàng</h1>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          <div ref={ref} className={`lg:col-span-3 fade-up ${inView ? 'in-view' : ''}`}>
            <div className="bg-white rounded-2xl p-6 shadow-sm">
              <h2 className="font-bold text-gray-700 text-base mb-5 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-primary text-white text-xs flex items-center justify-center font-bold">1</span>
                Thông tin liên hệ
              </h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Họ và tên *</label>
                    <input name="name" required value={form.name} onChange={handleChange}
                      placeholder="Nguyễn Văn A"
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Số điện thoại *</label>
                    <input name="phone" required value={form.phone} onChange={handleChange}
                      placeholder="0938 xxx xxx"
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Email</label>
                  <input name="email" type="email" value={form.email} onChange={handleChange}
                    placeholder="email@example.com"
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Tên công ty</label>
                  <input name="company" value={form.company} onChange={handleChange}
                    placeholder="Công ty TNHH Bảo Tín"
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Hình thức nhận hàng *</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className={`flex items-start gap-2.5 border rounded-xl px-4 py-3 text-sm cursor-pointer transition-colors ${!isPickup ? 'border-primary bg-primary-light/40' : 'border-gray-200'}`}>
                      <input type="radio" name="deliveryMethod" value="delivery" checked={!isPickup} onChange={handleChange}
                        className="mt-0.5 accent-[#0057A8]" />
                      <span>
                        <span className="block font-semibold text-gray-700">Giao hàng tận nơi</span>
                        <span className="block text-xs text-gray-500 mt-0.5">Giao đến địa chỉ của bạn</span>
                      </span>
                    </label>
                    <label className={`flex items-start gap-2.5 border rounded-xl px-4 py-3 text-sm cursor-pointer transition-colors ${isPickup ? 'border-primary bg-primary-light/40' : 'border-gray-200'}`}>
                      <input type="radio" name="deliveryMethod" value="pickup" checked={isPickup} onChange={handleChange}
                        className="mt-0.5 accent-[#0057A8]" />
                      <span>
                        <span className="block font-semibold text-gray-700">Nhận tại cửa hàng</span>
                        <span className="block text-xs text-gray-500 mt-0.5">Đến lấy trực tiếp tại QMG</span>
                      </span>
                    </label>
                  </div>
                  {isPickup && (
                    <div className="mt-3 rounded-xl bg-primary-light/40 border border-primary/20 px-4 py-3 text-sm text-gray-700">
                      <p className="font-semibold">Cửa hàng QMG</p>
                      <p>3/49 Đường Thủ Khoa Huân – Thuận Giao</p>
                      <p className="text-xs text-gray-500 mt-1">Nhân viên QMG sẽ gọi điện xác nhận thời gian nhận hàng với bạn.</p>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">{isPickup ? 'Địa chỉ liên hệ (không bắt buộc)' : 'Địa chỉ giao hàng *'}</label>
                  <input name="address" required={!isPickup} value={form.address} onChange={handleChange}
                    placeholder="Số nhà, đường, phường, quận..."
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">{isPickup ? 'Tỉnh / Thành phố (không bắt buộc)' : 'Tỉnh / Thành phố *'}</label>
                  <select name="province" required={!isPickup} value={form.province} onChange={handleChange}
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary bg-white">
                    <option value="">Chọn tỉnh / thành phố</option>
                    {PROVINCES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Ghi chú / Yêu cầu lắp đặt</label>
                  <textarea name="note" rows={3} value={form.note} onChange={handleChange}
                    placeholder="Ví dụ: lắp tại phòng ngủ tầng 2, muốn lắp vào cuối tuần, cần thêm ống đồng..."
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary resize-none" />
                </div>

                {turnstileEnabled && (
                  <div className="pt-1 flex justify-center">
                    <div ref={turnstileRef} />
                  </div>
                )}
                <div className="pt-2">
                  <button type="submit" disabled={loading}
                    className="w-full bg-primary text-white py-3.5 rounded-full font-bold hover:bg-primary-dark transition-colors text-sm shadow-lg disabled:opacity-60">
                    {loading ? 'Đang gửi đơn...' : 'Xác nhận đặt hàng'}
                  </button>
                  <p className="text-xs text-gray-400 text-center mt-2">
                    Nhân viên sẽ gọi xác nhận đơn hàng và tư vấn lắp đặt trong 5–15 phút (giờ làm việc 7h30–17h).
                  </p>
                </div>
              </form>
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl p-6 shadow-sm sticky top-24">
              <h2 className="font-bold text-gray-700 text-base mb-5 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-primary text-white text-xs flex items-center justify-center font-bold">2</span>
                Đơn hàng ({totalQty} sản phẩm)
              </h2>

              <div className="flex flex-col gap-4 mb-5">
                {items.map(item => (
                  <div key={item.cartKey || item.slug} className="flex gap-3 items-start">
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-gray-100 shrink-0">
                      <img src={cloudinaryOptimized(item.images?.[0] || item.image, 200)} alt={item.name} className="w-full h-full object-cover" loading="lazy" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-gray-700 line-clamp-2 leading-snug">{item.name}</p>
                      {item.variantLabel && (
                        <p className="text-[11px] text-gray-500 mt-0.5">
                          Loại: <span className="font-semibold text-gray-700">{item.variantLabel}</span>
                        </p>
                      )}
                      <p className="text-xs text-gray-400 mt-0.5">SL: {item.qty}</p>
                    </div>
                    <div className="shrink-0 text-sm font-bold text-primary whitespace-nowrap">
                      {item.priceNum > 0 ? formatVND(item.priceNum * item.qty) : 'Liên hệ'}
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-gray-100 pt-4 space-y-2">
                <div className="flex justify-between text-sm text-gray-500">
                  <span>Phí vận chuyển</span>
                  {isPickup ? (
                    <span className="text-green-600 font-medium">Nhận tại cửa hàng — miễn phí</span>
                  ) : form.province ? (
                    <span className={ship.freeShip ? 'text-green-600 font-medium' : 'text-amber-600 font-medium'}>{ship.label}</span>
                  ) : (
                    <span className="text-gray-400">Chọn tỉnh/thành</span>
                  )}
                </div>
                {!isPickup && form.province && !ship.freeShip && (
                  <p className="text-xs text-amber-600 -mt-1">{ship.note}</p>
                )}
                <div className="flex justify-between font-bold text-gray-800 pt-2 border-t border-gray-100">
                  <span>Tổng cộng</span>
                  <span className="text-primary text-lg">
                    {totalPrice > 0 ? formatVND(totalPrice) : 'Liên hệ báo giá'}
                  </span>
                </div>
              </div>


              <Link to="/"
                className="block text-center text-sm text-primary font-medium mt-4 hover:underline">
                ← Tiếp tục mua sắm
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
