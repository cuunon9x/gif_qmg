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

/**
 * Room-area buckets for air conditioners (may-lanh only). Boundaries match
 * the buying guide on the category page (Dưới 15m² → 1HP, 15–20m² → 1.5HP,
 * 20–30m² → 2HP, trên 30m² → 2.5HP).
 * NOTE: there is no CSPF data in the specs — structuredSpecs has no CSPF
 * field, so no CSPF filter is offered.
 * Staff enter roomArea as free text ("Dưới 15m²", "15–20m²", "12–18m²",
 * "30–40 m²", "40–60m²", "5–20m²", …), so each raw value is parsed to a
 * representative number — midpoint of a range, half of a "Dưới X" ceiling,
 * the number itself for a single value — and bucketed from that.
 */
export const AREA_BUCKETS = [
  { id: 'under15', label: 'Dưới 15m²', min: 0, max: 15 },
  { id: '15to20', label: '15–20m²', min: 15, max: 20 },
  { id: '20to30', label: '20–30m²', min: 20, max: 30 },
  { id: 'over30', label: 'Trên 30m²', min: 30, max: Infinity },
]

export function bucketOfArea(raw) {
  const s = String(raw || '')
    .toLowerCase()
    .replace(/[–—]/g, '-')
    .replace(/m²|m2/g, 'm')
  const nums = (s.match(/\d+(?:[.,]\d+)?/g) || []).map((n) => parseFloat(n.replace(',', '.')))
  if (!nums.length) return null
  let rep
  if (/dưới|duoi|</.test(s)) rep = nums[0] / 2 // "Dưới X" covers 0–X
  else if (nums.length >= 2) rep = (nums[0] + nums[1]) / 2
  else rep = nums[0]
  if (rep < 15) return 'under15'
  if (rep <= 20) return '15to20'
  if (rep <= 30) return '20to30'
  return 'over30'
}

/** Area buckets actually present in a product list, in bucket order. */
export function areaOptions(products) {
  const seen = new Set()
  for (const p of products || []) {
    for (const v of p?.variants || []) {
      const b = bucketOfArea(v?.structuredSpecs?.roomArea)
      if (b) seen.add(b)
    }
  }
  return AREA_BUCKETS.filter((b) => seen.has(b.id))
}

export function matchesArea(product, areaId) {
  return (product?.variants || []).some(
    (v) => bucketOfArea(v?.structuredSpecs?.roomArea) === areaId,
  )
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

export function filterProducts(list, { brand, band, hp, inverter, area, min, max }) {
  return (list || []).filter((p) => {
    if (brand && brand !== 'all' && p.category !== brand) return false
    if (band && band !== 'all' && bandOf(minPriceNum(p)) !== band) return false
    if (hp && hp !== 'all' && !matchesHp(p, hp)) return false
    if (inverter && !hasInverter(p)) return false
    if (area && area !== 'all' && !matchesArea(p, area)) return false
    const price = minPriceNum(p)
    if (min != null && price < min) return false
    if (max != null && price > max) return false
    return true
  })
}
