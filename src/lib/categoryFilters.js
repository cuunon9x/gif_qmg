import { minPriceNum, saleInfo } from './search.js'

/** Sort options shared by the search page and the category pages. */
export const SORTS = [
  { id: 'featured', label: 'Nổi bật' },
  { id: 'newest', label: 'Mới nhất' },
  { id: 'bestseller', label: 'Bán chạy' },
  { id: 'priceAsc', label: 'Giá tăng dần' },
  { id: 'priceDesc', label: 'Giá giảm dần' },
  { id: 'discount', label: 'Giảm nhiều nhất' },
]

/** Price bands shared by the search page and the category pages. */
export const BANDS = [
  { id: 'all', label: 'Mọi mức giá' },
  { id: 'under10', label: 'Dưới 10 triệu' },
  { id: '10to15', label: '10 – 15 triệu' },
  { id: 'over15', label: 'Trên 15 triệu' },
]

export function bandOf(price) {
  if (price < 10000000) return 'under10'
  if (price <= 15000000) return '10to15'
  return 'over15'
}

/**
 * Capacity (HP) options actually present in a product list, derived from
 * variant labels like "1HP", "1.5HP", "2.0HP". Sorted ascending.
 */
export function hpOptions(products) {
  const map = new Map()
  for (const p of products || []) {
    for (const v of p?.variants || []) {
      const m = String(v?.label || '').match(/^(\d+(?:\.\d+)?)\s*HP/i)
      if (!m) continue
      const num = parseFloat(m[1])
      const id = String(num)
      if (!map.has(id)) map.set(id, { id, label: `${id} HP`, num })
    }
  }
  return [...map.values()].sort((a, b) => a.num - b.num)
}

export function matchesHp(product, hpId) {
  return (product?.variants || []).some((v) => {
    const m = String(v?.label || '').match(/^(\d+(?:\.\d+)?)\s*HP/i)
    return m && String(parseFloat(m[1])) === hpId
  })
}

/** Same detection as ProductCard's "Inverter" spec chip: the name says so. */
export function hasInverter(product) {
  return /inverter/i.test(product?.name || '')
}

// Creation timestamp for the "Mới nhất" sort (audit tracking, 12/2026).
// createdAt is null for products created before tracking shipped; they
// count as epoch 0 (oldest), with id order as the tie-break (ids were
// assigned sequentially, so id order is roughly creation order).
function tsOf(p) {
  const t = Date.parse(p?.createdAt || '')
  return Number.isFinite(t) ? t : 0
}

export function applySort(list, sort) {
  if (sort === 'newest') return [...list].sort((a, b) => tsOf(b) - tsOf(a) || (Number(b.id) || 0) - (Number(a.id) || 0))
  if (sort === 'bestseller') return [...list].sort((a, b) => (Number(b.soldCount) || 0) - (Number(a.soldCount) || 0))
  if (sort === 'priceAsc') return [...list].sort((a, b) => minPriceNum(a) - minPriceNum(b))
  if (sort === 'priceDesc') return [...list].sort((a, b) => minPriceNum(b) - minPriceNum(a))
  if (sort === 'discount') return [...list].sort((a, b) => saleInfo(b).discount - saleInfo(a).discount)
  return list
}

export function filterProducts(list, { brand, band, hp, inverter }) {
  return (list || []).filter((p) => {
    if (brand && brand !== 'all' && p.category !== brand) return false
    if (band && band !== 'all' && bandOf(minPriceNum(p)) !== band) return false
    if (hp && hp !== 'all' && !matchesHp(p, hp)) return false
    if (inverter && !hasInverter(p)) return false
    return true
  })
}
