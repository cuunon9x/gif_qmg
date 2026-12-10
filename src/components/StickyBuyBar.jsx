import UiIcon from './UiIcon'
import { cloudinaryOptimized } from '../lib/cloudinary'

// Sticky bottom buy bar on the product detail page, in the style of
// Dien May Xanh: always visible, with thumbnail, name, price and the
// add-to-cart / buy-now buttons. "Mua ngay" adds the item and goes
// straight to checkout.
export default function StickyBuyBar({
  image,
  name,
  price,
  originalPrice,
  discount,
  disabled,
  addedMsg,
  onAddToCart,
  onBuyNow,
}) {
  return (
    <div className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-gray-200 shadow-[0_-4px_16px_rgba(0,0,0,0.08)]">
      <div className="max-w-7xl mx-auto px-4 py-2.5 flex items-center gap-2 sm:gap-3">
        {image && (
          <img src={cloudinaryOptimized(image, 200)} alt="" className="hidden sm:block w-12 h-12 rounded-lg object-cover shrink-0" />
        )}
        <div className="flex-1 min-w-0">
          <p className="hidden sm:block font-bold text-sm text-gray-800 truncate">{name}</p>
          <p className="flex items-baseline gap-2">
            <span className="text-base sm:text-lg font-extrabold text-primary whitespace-nowrap">{price}</span>
            {discount > 0 && originalPrice && (
              <span className="hidden sm:inline text-gray-400 line-through text-xs whitespace-nowrap">{originalPrice}</span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onAddToCart}
          disabled={disabled}
          className="shrink-0 border-2 border-primary text-primary font-bold px-3 sm:px-5 py-2.5 rounded-full text-xs sm:text-sm hover:bg-primary-light transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {addedMsg ? '✓ Đã thêm!' : (<><span aria-hidden="true" className="hidden sm:inline"><UiIcon name="cart" className="mr-1 h-4 w-4" /></span>Thêm vào giỏ</>)}
        </button>
        <button
          type="button"
          onClick={onBuyNow}
          disabled={disabled}
          className="shrink-0 bg-primary text-white font-bold px-3 sm:px-6 py-2.5 rounded-full text-xs sm:text-sm shadow hover:bg-primary-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Mua ngay
        </button>
      </div>
    </div>
  )
}
