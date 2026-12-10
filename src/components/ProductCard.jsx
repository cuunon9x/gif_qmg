import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { defaultCompareVariantId, useCompare } from '../context/CompareContext'
import { displayPrice, formatVND, discountPercent, formatSoldCount } from '../lib/price'
import UiIcon from './UiIcon'
import { cloudinaryOptimized } from '../lib/cloudinary'

export default function ProductCard({ product, className = '' }) {
  const { slug, name, image, images, badge } = product
  const primaryImage = cloudinaryOptimized((Array.isArray(images) && images.length ? images[0] : null) || image, 800)
  const { add, items } = useCart()
  const { toggle, has } = useCompare()
  const inCompare = has(slug)
  const [added, setAdded] = useState(false)
  const inCart = items.some(i => i.slug === slug)
  const hasVariants = Array.isArray(product?.variants) && product.variants.length > 0
  const shownPrice = (() => {
    if (!hasVariants) return displayPrice(product)
    const nums = product.variants.map((v) => Number(v?.priceNum) || 0).filter((n) => n > 0)
    if (!nums.length) return displayPrice(product)
    const min = Math.min(...nums)
    return `Từ ${displayPrice({ ...product, priceNum: min })}`
  })()

    const variantNums = hasVariants ? product.variants.map((v) => Number(v?.priceNum) || 0).filter((n) => n > 0) : []
  const effectivePriceNum = variantNums.length ? Math.min(...variantNums) : (Number(product?.priceNum) || 0)
  const saleVariant = hasVariants
    ? product.variants
        .filter((v) => Number(v?.originalPriceNum) > Number(v?.priceNum) && Number(v?.priceNum) > 0)
        .sort((a, b) => Number(a?.priceNum) - Number(b?.priceNum))[0]
    : null
  const effectiveOriginalPriceNum = saleVariant ? Number(saleVariant.originalPriceNum) : (Number(product?.originalPriceNum) || 0)
  const discount = discountPercent(saleVariant ? Number(saleVariant.priceNum) : effectivePriceNum, effectiveOriginalPriceNum)
  const soldText = formatSoldCount(product?.soldCount)
  const ratingNum = Number(product?.rating) || 0
  const saleTotal = saleVariant ? (Number(saleVariant.saleTotal) || 0) : (Number(product?.saleTotal) || 0)
  const saleClaimed = Math.min(saleVariant ? (Number(saleVariant.saleClaimed) || 0) : (Number(product?.saleClaimed) || 0), saleTotal)

  // Spec chips overlaid on the card image (up to 3, visible on mobile too):
  // the first variant's label (the HP label for air conditioners), its
  // room area from structuredSpecs, and "Inverter" when the name says so.
  // Only chips with real values are shown; the overlay adds no card height.
  const specChips = (() => {
    const chips = []
    const variants = Array.isArray(product?.variants) ? product.variants : []
    const first = variants[0]
    if (first?.label) chips.push(first.label)
    const roomArea = String(first?.structuredSpecs?.roomArea || '').trim()
    if (roomArea) chips.push(roomArea)
    if (/inverter/i.test(product?.name || '') && !chips.includes('Inverter')) chips.push('Inverter')
    return chips.slice(0, 3)
  })()

function handleAdd(e) {
    e.preventDefault()
    if (hasVariants) return
    add(product, 1)
    setAdded(true)
    setTimeout(() => setAdded(false), 1500)
  }

  return (
    <div className={`card-shimmer group bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-lg border border-gray-100 hover:-translate-y-1 transition-all duration-300 ${className}`}>
      {/* Image */}
      <Link to={`/san-pham/${slug}`} className="block relative overflow-hidden aspect-[5/4] bg-gray-50">
        <img
          src={primaryImage}
          alt={name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
        {badge && (
          <span className="absolute top-2 left-2 bg-primary text-white text-[11px] font-bold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full shadow">
            {badge}
          </span>
        )}
        {inCart && (
          <span className="absolute top-2 right-2 bg-green-500 text-white text-[10px] font-bold px-2.5 py-1 rounded-full">
            ✓ Trong giỏ
          </span>
        )}
        {specChips.length > 0 && (
          <span className="absolute bottom-2 left-2 flex flex-wrap gap-1 sm:gap-1.5">
            {specChips.map((c) => (
              <span key={c} className="bg-white/90 text-gray-700 text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
                {c}
              </span>
            ))}
          </span>
        )}
      </Link>

      {/* Info */}
      <div className="p-3 sm:p-4">
        <Link to={`/san-pham/${slug}`}>
          <h3 className="font-semibold text-gray-800 text-[13px] sm:text-sm leading-snug mb-1 hover:text-primary transition-colors line-clamp-2">
            {name}
          </h3>
        </Link>
        <p className="text-primary font-bold text-[15px] sm:text-base mb-1">{shownPrice}</p>
      {discount > 0 && (
        <p className="text-xs mb-1 sm:mb-1.5">
          <span className="text-gray-400 line-through mr-1">{formatVND(effectiveOriginalPriceNum)}</span>
          <span className="text-red-500 font-bold">-{discount}%</span>
        </p>
      )}
      {(ratingNum > 0 || soldText) && (
        <p className="text-xs text-gray-500 mb-1 sm:mb-1.5">
          {ratingNum > 0 && <span className="text-amber-500 font-semibold">★ {ratingNum.toFixed(1)}</span>}
          {ratingNum > 0 && soldText && ' • '}
          {soldText && <span>Đã bán {soldText}</span>}
        </p>
      )}
      {saleTotal > 0 && (
        <div className="mb-1.5 sm:mb-2">
          <div className="relative h-4 rounded-full bg-amber-100 overflow-hidden">
            <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-amber-300 to-amber-500" style={{ width: `${Math.round((saleClaimed / saleTotal) * 100)}%` }} />
            <span className="relative flex items-center justify-center h-full text-[10px] font-bold text-amber-800"><UiIcon name="flame" className="mr-0.5 h-3 w-3" />{saleClaimed}/{saleTotal} Suất</span>
          </div>
        </div>
      )}
        {hasVariants ? (
          <Link
            to={`/san-pham/${slug}`}
            className="block w-full text-center text-xs font-bold py-1.5 sm:py-2 rounded-full transition-all bg-primary text-white hover:bg-primary-dark"
          >
            Xem chi tiết
          </Link>
        ) : (
          <button
            onClick={handleAdd}
            className={`w-full text-center text-xs font-bold py-1.5 sm:py-2 rounded-full transition-all ${
              added
                ? 'bg-green-500 text-white'
                : 'bg-primary text-white hover:bg-primary-dark'
            }`}
          >
            {added ? '✓ Đã Thêm' : (<><UiIcon name="cart" className="mr-1 h-3.5 w-3.5" />Thêm Vào Giỏ</>)}
          </button>
        )}
        <button
          type="button"
          onClick={() => toggle(product, defaultCompareVariantId(product))}
          className={`mt-1.5 w-full text-center text-xs font-bold py-1.5 sm:py-2 rounded-full transition-all border ${
            inCompare
              ? 'bg-green-50 text-green-700 border-green-300'
              : 'bg-white text-primary border-primary/40 hover:bg-primary-light'
          }`}
        >
          {inCompare ? '✓ Đã thêm vào so sánh' : '⊕ Thêm vào so sánh'}
        </button>
      </div>
    </div>
  )
}
