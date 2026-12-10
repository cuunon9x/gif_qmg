// Server-side product listing/detail API (12/2026). The backend exposes
// GET /api/products/:slug (one product) and a paginated/filtered
// GET /api/products (page/limit/category/brand/q/hp/inverter/area/band/
// min/max/sort + facets). The prerender build and CatalogContext still use
// the plain array form; the listing/detail pages use these helpers so a
// page only downloads the products it shows instead of the whole catalog.
const API_BASE = import.meta.env.VITE_API_URL || 'https://api.dienmayqmg.com'

// Debounce delay (ms) for typed inputs that trigger a fetch (search text,
// manual min/max price). The user set 500ms (12/2026): typing must not
// fire one request per keystroke. Discrete selections (HP, Inverter,
// area, category, sort) and "Load more" fire one request per action and
// do not use this delay.
export const FETCH_DEBOUNCE_MS = 500

export function buildProductQuery(params) {
  const q = new URLSearchParams()
  if (params.category) q.set('category', params.category)
  if (params.brand) q.set('brand', params.brand)
  if (params.q) q.set('q', params.q)
  if (params.hp) q.set('hp', params.hp)
  if (params.inverter) q.set('inverter', 'true')
  if (params.featured) q.set('featured', 'true')
  if (params.area) q.set('area', params.area)
  if (params.band) q.set('band', params.band)
  if (params.min != null) q.set('min', String(params.min))
  if (params.max != null) q.set('max', String(params.max))
  if (params.sort) q.set('sort', params.sort)
  q.set('page', String(params.page || 1))
  q.set('limit', String(params.limit || 20))
  return q.toString()
}

const EMPTY_FACETS = { hp: [], area: [], hasInverter: false, brands: [], priceByHp: [] }

export async function fetchProductPage(params, signal) {
  const res = await fetch(`${API_BASE}/api/products?${buildProductQuery(params)}`, { signal })
  if (!res.ok) throw new Error(`Product list failed: ${res.status}`)
  const data = await res.json()
  return {
    products: Array.isArray(data.products)
      ? data.products
      : (Array.isArray(data.items) ? data.items : []),
    total: Number(data.total) || 0,
    page: Number(data.page) || 1,
    limit: Number(data.limit || data.pageSize) || 20,
    totalPages: Number(data.totalPages) || 1,
    facets: data.facets && typeof data.facets === 'object' ? data.facets : EMPTY_FACETS,
  }
}

// One product by slug (404 → null, so the caller can show "not found").
// Also accepts a numeric id, like the backend.
export async function fetchProductBySlug(slug, signal) {
  const res = await fetch(`${API_BASE}/api/products/${encodeURIComponent(slug)}`, { signal })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Product detail failed: ${res.status}`)
  return res.json()
}

// Several products by slug, fetched in parallel (compare page / tray /
// cart: at most a handful of slugs, so individual detail calls are cheaper
// than downloading the whole catalog). Returns a Map slug → product;
// slugs that 404 are simply absent. A single failed fetch does not fail
// the rest.
export async function fetchProductsBySlugs(slugs, signal) {
  const list = [...new Set((slugs || []).filter(Boolean))]
  const out = new Map()
  if (!list.length) return out
  const results = await Promise.all(
    list.map((slug) =>
      fetchProductBySlug(slug, signal)
        .then((p) => ({ slug, product: p }))
        .catch(() => ({ slug, product: null })),
    ),
  )
  for (const { slug, product } of results) {
    if (product) out.set(slug, product)
  }
  return out
}
