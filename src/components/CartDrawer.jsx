import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { displayPrice } from '../lib/price'
import { fetchProductsBySlugs } from '../lib/productApi'
import UiIcon from './UiIcon'
import { cloudinaryOptimized } from '../lib/cloudinary'

export default function CartDrawer({ open, onClose }) {
  const { items, totalQty, totalPrice, formatVND, remove, updateQty, changeVariant } = useCart()
  // Lazy catalog (12/2026): the cart items' products are fetched
  // individually by slug (only while the drawer is open) instead of
  // downloading the whole catalog. The fetch powers the variant
  // dropdown and the 'no longer sold' check.
  const [productBySlug, setProductBySlug] = useState(new Map())
  const [checking, setChecking] = useState(false)
  const [hasChecked, setHasChecked] = useState(false)
  const itemSlugs = items.map((it) => it.slug).filter(Boolean).join(',')
  useEffect(() => {
    if (!open || !items.length) return undefined
    const ctrl = new AbortController()
    let cancelled = false
    setChecking(true)
    fetchProductsBySlugs(items.map((it) => it.slug), ctrl.signal)
      .then((map) => { if (!cancelled) { setProductBySlug(map); setHasChecked(true) } })
      .catch(() => {})
      .finally(() => { if (!cancelled) setChecking(false) })
    return () => { cancelled = true; ctrl.abort() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, itemSlugs])
  // Cart keys whose product no longer exists in the live catalog (hidden
  // by the shop, e.g. deactivated by admin) — checkout would reject them.
  // Only flagged after the check finishes, so a slow fetch never
  // falsely marks items as gone.
  const goneKeys = useMemo(() => {
    if (checking || !hasChecked) return new Set()
    return new Set(
      items.filter((it) => it.slug && !productBySlug.has(it.slug)).map((it) => it.cartKey || it.slug),
    )
  }, [items, productBySlug, checking, hasChecked])

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        className={`fixed inset-0 bg-black/50 z-50 transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      />

      {/* Drawer */}
      <div className={`fixed top-0 right-0 h-full w-full max-w-md bg-white z-50 flex flex-col shadow-2xl transition-transform duration-300 ${open ? 'translate-x-0' : 'translate-x-full'}`}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-primary-light">
          <h2 className="font-bold text-gray-800 text-lg flex items-center gap-2">
            <UiIcon name="cart" className="h-5 w-5" /> Giỏ Hàng
            {totalQty > 0 && (
              <span className="bg-primary text-white text-xs font-bold px-2 py-0.5 rounded-full">{totalQty}</span>
            )}
          </h2>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-gray-200 transition-colors">
            <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center gap-3">
              <div className="text-gray-300"><UiIcon name="cart" className="h-14 w-14" /></div>
              <p className="text-gray-500 text-sm">Giỏ hàng đang trống</p>
              <button onClick={onClose}
                className="text-primary text-sm font-semibold hover:underline">
                ← Tiếp tục mua sắm
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {items.map(item => (
                <div key={item.cartKey || item.slug} className="flex gap-4 py-3 border-b border-gray-100 last:border-0">
                  {/* Image */}
                  <Link to={`/san-pham/${item.slug}`} onClick={onClose}
                    className="shrink-0 w-20 h-20 rounded-xl overflow-hidden bg-gray-100">
                    <img src={cloudinaryOptimized(item.images?.[0] || item.image, 200)} alt={item.name} className="w-full h-full object-cover" loading="lazy" />
                  </Link>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <Link to={`/san-pham/${item.slug}`} onClick={onClose}>
                      <p className="text-sm font-semibold text-gray-800 leading-snug line-clamp-2 hover:text-primary transition-colors">
                        {item.name}
                      </p>
                    </Link>
                    {(() => {
                      const product = productBySlug.get(item.slug)
                      const variants = Array.isArray(product?.variants) ? product.variants : []
                      if (variants.length > 1) {
                        return (
                          <select
                            value={item.variantId || ''}
                            onChange={(e) => changeVariant(item.cartKey || item.slug, product, e.target.value)}
                            className="mt-1 max-w-full text-xs font-medium text-gray-700 border border-gray-200 rounded-lg px-2 py-1 bg-white outline-none focus:ring-2 focus:ring-primary/30"
                            aria-label="Đổi loại sản phẩm"
                          >
                            {variants.map(v => (
                              <option key={v.id} value={v.id}>{v.label}</option>
                            ))}
                          </select>
                        )
                      }
                      return item.variantLabel ? (
                        <p className="text-xs text-gray-500 mt-0.5">
                          Loại: <span className="font-semibold text-gray-700">{item.variantLabel}</span>
                        </p>
                      ) : null
                    })()}
                    {goneKeys.has(item.cartKey || item.slug) && (
                      <p className="text-xs text-amber-600 mt-1">
                        Sản phẩm này hiện không còn bán — hãy xóa khỏi giỏ trước khi đặt hàng.
                      </p>
                    )}
                    <p className="text-primary font-bold text-sm mt-1">{displayPrice(item)}</p>

                    {/* Qty controls */}
                    <div className="flex items-center justify-between mt-2">
                      <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden">
                        <button
                          type="button"
                          onClick={() => updateQty(item.cartKey || item.slug, item.qty - 1)}
                          className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 text-gray-600 font-bold transition-colors"
                        >−</button>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          value={item.qty}
                          onChange={(e) => {
                            const raw = e.target.value
                            if (raw === '') return
                            const n = Math.floor(Number(raw) || 1)
                            updateQty(item.cartKey || item.slug, n)
                          }}
                          onBlur={(e) => {
                            const n = Math.floor(Number(e.target.value) || 1)
                            updateQty(item.cartKey || item.slug, n)
                          }}
                          className="w-12 h-8 text-center text-sm font-semibold border-x border-gray-200 outline-none focus:ring-2 focus:ring-primary/30"
                        />
                        <button
                          type="button"
                          onClick={() => updateQty(item.cartKey || item.slug, item.qty + 1)}
                          className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 text-gray-600 font-bold transition-colors"
                        >+</button>
                      </div>
                      <button
                        onClick={() => remove(item.cartKey || item.slug)}
                        className="text-gray-400 hover:text-red-500 transition-colors p-1"
                        title="Xóa"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="px-5 py-5 border-t border-gray-100 bg-white">
            {/* Subtotal */}
            <div className="flex items-center justify-between mb-1 text-sm text-gray-500">
              <span>{totalQty} sản phẩm</span>
            </div>
            <div className="flex items-center justify-between mb-4">
              <span className="font-bold text-gray-800">Tổng cộng</span>
              <span className="font-extrabold text-xl text-primary">
                {totalPrice > 0 ? formatVND(totalPrice) : 'Liên hệ báo giá'}
              </span>
            </div>
            <p className="text-xs text-gray-400 mb-4 text-center">
              * Giá chưa bao gồm phí lắp đặt, vật tư & vận chuyển. Sẽ xác nhận khi thanh toán.
            </p>
            <Link
              to="/checkout"
              onClick={onClose}
              className="block w-full text-center bg-primary text-white font-bold py-3 rounded-full hover:bg-primary-dark transition-colors text-sm mb-2"
            >
              Tiến Hành Đặt Hàng →
            </Link>
            <button
              onClick={onClose}
              className="block w-full text-center border border-gray-200 text-gray-600 font-medium py-2.5 rounded-full hover:bg-gray-50 transition-colors text-sm"
            >
              Tiếp Tục Mua Sắm
            </button>
          </div>
        )}
      </div>
    </>
  )
}
