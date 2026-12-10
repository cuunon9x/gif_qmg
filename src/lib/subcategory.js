// Subcategory int-id resolution (12/2026 migration).
//
// Subcategory document IDs are now integers (stored as string doc IDs,
// exactly like product ids: doc "2" holds { id: 2, slug:
// 'mitsubishi-electric', ... }). The slug is only the URL key. A
// product's `category` is the subcategory int id (number).
//
// During the transition a product's `category` may still be the old slug
// string, and a subcategory may not have an `id` field yet — so every
// helper here accepts BOTH forms. Subcategory slugs are never purely
// numeric, so a purely numeric value is unambiguously an id and any
// other string is a slug.

// Int id of a subcategory (number), or null when it has none yet
// (pre-migration doc whose doc ID is the slug).
export function subIntId(sub) {
  const n = Number(sub?.id)
  return Number.isFinite(n) && n > 0 ? n : null
}

// Is this value an int id (number, or a purely numeric string)?
export function isSubId(value) {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0
  return typeof value === 'string' && /^\d+$/.test(value.trim()) && Number(value) > 0
}

// Find a subcategory by its URL slug (the URL key — unchanged by the
// migration). Returns the subcategory or null.
export function subBySlug(subcategories, slug) {
  const list = Array.isArray(subcategories) ? subcategories : []
  return list.find((s) => s?.slug === slug) || null
}

// Resolve a product's brand subcategory. product.category may be the
// subcategory int id (number, after the migration) or the old slug
// string. Matches either. Returns the subcategory or null.
export function subOfProduct(subcategories, product) {
  const cat = product?.category
  if (cat == null || cat === '') return null
  const list = Array.isArray(subcategories) ? subcategories : []
  if (isSubId(cat)) {
    const byId = list.find((s) => subIntId(s) === Number(cat))
    if (byId) return byId
  }
  return list.find((s) => s?.slug === cat) || null
}

// Parent category slug of a product, via its brand subcategory.
export function parentSlugOfProduct(subcategories, product) {
  return subOfProduct(subcategories, product)?.parentSlug || ''
}

// The set of category values (canonical strings) that identify a
// subcategory, for membership tests against product.category: its int
// id (as a string) when it has one, plus its slug. A product matches
// when String(product.category) is in this set — so old slug-stored and
// new int-stored products both match.
export function categoryKeysOf(sub) {
  const out = new Set()
  const id = subIntId(sub)
  if (id != null) out.add(String(id))
  if (sub?.slug) out.add(String(sub.slug))
  return out
}

// Does this product belong to the given subcategory (by int id or slug)?
export function productInSub(subcategories, product, sub) {
  if (!sub) return false
  const keys = categoryKeysOf(sub)
  return keys.has(String(product?.category))
}
