import { discountPercent } from './price.js'

// Diacritic-insensitive normalisation: lowercase, strip combining marks,
// đ -> d, collapse whitespace. Same approach as the admin products page,
// plus the đ handling that page lacks.
export function normalizeVi(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim()
}

export function minPriceNum(product) {
  const variants = Array.isArray(product?.variants) ? product.variants : []
  const nums = variants.map((v) => Number(v?.priceNum) || 0).filter((n) => n > 0)
  if (nums.length) return Math.min(...nums)
  return Number(product?.priceNum) || 0
}

// Same sale resolution as ProductCard: the cheapest on-sale variant wins,
// otherwise the product-level sale fields.
export function saleInfo(product) {
  const variants = Array.isArray(product?.variants) ? product.variants : []
  const saleVariant = variants
    .filter((v) => Number(v?.originalPriceNum) > Number(v?.priceNum) && Number(v?.priceNum) > 0)
    .sort((a, b) => Number(a?.priceNum) - Number(b?.priceNum))[0] || null
  const priceNum = saleVariant ? Number(saleVariant.priceNum) : minPriceNum(product)
  const originalPriceNum = saleVariant
    ? Number(saleVariant.originalPriceNum)
    : (Number(product?.originalPriceNum) || 0)
  return {
    priceNum,
    originalPriceNum,
    discount: discountPercent(priceNum, originalPriceNum),
    saleTotal: saleVariant ? (Number(saleVariant.saleTotal) || 0) : (Number(product?.saleTotal) || 0),
    saleClaimed: saleVariant ? (Number(saleVariant.saleClaimed) || 0) : (Number(product?.saleClaimed) || 0),
  }
}

import { subOfProduct } from './subcategory.js'

export function brandOf(product, subcategories) {
  // product.category is the subcategory int id (number) after the 12/2026
  // migration, or the old slug string before it — subOfProduct matches
  // either form.
  return subOfProduct(subcategories, product)
}

function productHaystack(product, subcategories, categories) {
  const brand = brandOf(product, subcategories)
  const parent = (Array.isArray(categories) ? categories : []).find(
    (c) => c.slug === (brand?.parentSlug || product.category),
  )
  return normalizeVi(
    [
      product.name,
      product.slug,
      product.badge,
      product.subcatLabel,
      product.subcat,
      Array.isArray(product.tags) ? product.tags.join(' ') : product.tags,
      brand?.label,
      parent?.label,
    ]
      .filter(Boolean)
      .join(' '),
  )
}

function priceDigits(product) {
  const nums = [Number(product?.priceNum) || 0]
  ;(Array.isArray(product?.variants) ? product.variants : []).forEach((v) => {
    nums.push(Number(v?.priceNum) || 0)
  })
  return nums.filter((n) => n > 0).map(String).join(' ')
}

// Every query token must match the product (name/slug/badge/tags/brand/
// parent category, or price digits for numeric tokens like "8000000").
export function matchProducts(products, subcategories, categories, query) {
  const q = normalizeVi(query)
  if (!q) return []
  const tokens = q.split(' ').filter(Boolean)
  return (Array.isArray(products) ? products : []).filter((p) => {
    const hay = productHaystack(p, subcategories, categories)
    const digits = priceDigits(p)
    return tokens.every((t) => {
      if (hay.includes(t)) return true
      // Pure-number tokens (e.g. "8000000") match variant/product prices.
      // Mixed tokens like "1hp" must match the name instead, otherwise
      // any price containing the digit would match.
      if (/^\d+$/.test(t)) return digits.includes(t)
      return false
    })
  })
}
