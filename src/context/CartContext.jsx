import { createContext, useContext, useReducer, useEffect } from 'react'
import { trackAddToCart } from '../lib/analytics'

const CartContext = createContext(null)

const STORAGE_KEY = 'qmg_cart'

function buildCartKey({ slug, variantId }) {
  return `${slug || ''}::${variantId || ''}`
}

// TẠM TẮT TỒN KHO (12/2026): số lượng chỉ giới hạn dưới (>= 0), không
// kẹp theo tồn kho nữa — sản phẩm lên web luôn có hàng.
function clampQtyForItem(item, qty) {
  const n = Number(qty) || 0
  return Math.max(0, n)
}

function reducer(state, action) {
  switch (action.type) {
    case 'ADD': {
      const key = action.product?.cartKey || buildCartKey(action.product || {})
      const existing = state.find(i => i.cartKey === key)
      if (existing) {
        return state.map(i =>
          i.cartKey === key
            ? { ...i, qty: clampQtyForItem(i, i.qty + (action.qty || 1)) }
            : i
        )
      }
      const next = { ...action.product, cartKey: key, qty: action.qty || 1 }
      return [...state, { ...next, qty: clampQtyForItem(next, next.qty) }]
    }
    case 'REMOVE':
      return state.filter(i => i.cartKey !== action.cartKey)
    case 'UPDATE_QTY':
      if (action.qty <= 0) return state.filter(i => i.cartKey !== action.cartKey)
      return state.map(i => i.cartKey === action.cartKey ? { ...i, qty: clampQtyForItem(i, action.qty) } : i)
    case 'CHANGE_VARIANT': {
      const item = state.find(i => i.cartKey === action.cartKey)
      if (!item || !action.variant?.id) return state
      const newKey = buildCartKey({ slug: item.slug, variantId: action.variant.id })
      if (newKey === action.cartKey) return state
      const target = state.find(i => i.cartKey === newKey)
      if (target) {
        // Biến thể đích đã có sẵn một dòng riêng: gộp số lượng vào dòng đó, bỏ dòng cũ.
        return state
          .filter(i => i.cartKey !== action.cartKey)
          .map(i => i.cartKey === newKey ? { ...i, qty: clampQtyForItem(i, i.qty + item.qty) } : i)
      }
      return state.map(i => i.cartKey === action.cartKey ? {
        ...i,
        cartKey: newKey,
        variantId: action.variant.id,
        variantLabel: action.variant.label,
        priceNum: action.variant.priceNum,
        price: action.variant.price,
        originalPriceNum: action.variant.originalPriceNum,
      } : i)
    }
    case 'CLEAR':
      return []
    case 'LOAD':
      return action.items
    default:
      return state
  }
}

export function CartProvider({ children }) {
  const [items, dispatch] = useReducer(reducer, [])

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
      if (saved.length) dispatch({ type: 'LOAD', items: saved })
    } catch {}
  }, [])

  // Persist to localStorage on change
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }, [items])

  const totalQty = items.reduce((sum, i) => sum + i.qty, 0)
  const totalPrice = items.reduce((sum, i) => {
    const price = typeof i.priceNum === 'number' ? i.priceNum : 0
    return sum + price * i.qty
  }, 0)

  function formatVND(n) {
    return n.toLocaleString('vi-VN') + ' ₫'
  }

  const add = (product, qty = 1) => {
    dispatch({ type: 'ADD', product, qty })
    trackAddToCart(product, qty)
  }
  const remove = (cartKey) => dispatch({ type: 'REMOVE', cartKey })
  const updateQty = (cartKey, qty) => dispatch({ type: 'UPDATE_QTY', cartKey, qty })
  // Đổi biến thể của một dòng trong giỏ (cùng sản phẩm): tính giá theo
  // biến thể mới (rơi về giá sản phẩm nếu biến thể không có giá riêng),
  // giống logic buildProductForCart ở ProductDetailPage.
  const changeVariant = (cartKey, product, newVariantId) => {
    const variants = Array.isArray(product?.variants) ? product.variants : []
    const variant = variants.find(v => v?.id === newVariantId)
    if (!variant) return
    const variantPriceNum = Number(variant.priceNum) || 0
    dispatch({
      type: 'CHANGE_VARIANT',
      cartKey,
      variant: {
        id: variant.id,
        label: variant.label || '',
        priceNum: variantPriceNum > 0 ? variantPriceNum : (Number(product?.priceNum) || 0),
        price: variantPriceNum > 0 ? (typeof variant.price === 'string' ? variant.price : product?.price) : product?.price,
        originalPriceNum: Number(variant.originalPriceNum) || Number(product?.originalPriceNum) || 0,
      },
    })
  }
  const clear = () => dispatch({ type: 'CLEAR' })

  return (
    <CartContext.Provider value={{ items, totalQty, totalPrice, formatVND, add, remove, updateQty, changeVariant, clear, buildCartKey }}>
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}
