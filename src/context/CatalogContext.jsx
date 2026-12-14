import { createContext, useContext, useEffect, useMemo, useState } from 'react'

const API_BASE = import.meta.env.VITE_API_URL || 'https://api.dienmayqmg.com'

function apiHeaders(extra = {}) {
  return {
    ...extra,
  }
}

const CatalogContext = createContext(null)

// Lazy catalog (12/2026): the context NO LONGER downloads the full product
// catalog (~600KB) on app mount. `products` is only the per-page data the
// prerender embedded for first paint (e.g. one product on a detail page,
// the first 20 on a category page, featured/bestsellers on the homepage).
// Pages that need more products fetch them themselves via src/lib/productApi
// (single product by slug, or a paginated/filtered list). Categories and
// subcategories are small (6 + 43 items) and are still refreshed on mount
// so the nav stays fresh. Site content (projects/reels/photos/articles/
// sale banner) is refreshed by the pages that show it, as before.
export function CatalogProvider({ children, initialData }) {
  const [products, setProducts] = useState(initialData?.products ?? [])
  const [categories, setCategories] = useState(initialData?.categories ?? [])
  const [subcategories, setSubcategories] = useState(initialData?.subcategories ?? [])
  // Site content managed in the admin (projects, homepage reels, project photos, articles, sale banner)
  const [projects, setProjects] = useState(initialData?.projects ?? [])
  const [reels, setReels] = useState(initialData?.reels ?? [])
  const [projectPhotos, setProjectPhotos] = useState(initialData?.projectPhotos ?? [])
  const [articles, setArticles] = useState(initialData?.articles ?? [])
  // Per-parent-category stats for the homepage CategoryNav
  // ({ [parentSlug]: { count, minPrice, photo } }), embedded by the
  // prerender for first paint and refreshed by CategoryNav.
  const [categoryStats, setCategoryStats] = useState(initialData?.categoryStats ?? {})
  // Product counts per parent category / subcategory (0 included),
  // embedded by the prerender; SeoHead uses them for the
  // empty-category noindex decision.
  const [categoryCounts] = useState(initialData?.categoryCounts ?? null)
  const [subcategoryCounts] = useState(initialData?.subcategoryCounts ?? null)
  const SALE_BANNER_DEFAULT = { active: false, image: '', title: '', subtitle: '', ctaText: '', ctaLink: '' }
  function normSaleBanner(v) {
    return v && typeof v === 'object' && !Array.isArray(v) ? { ...SALE_BANNER_DEFAULT, ...v } : SALE_BANNER_DEFAULT
  }
  const [saleBanner, setSaleBanner] = useState(normSaleBanner(initialData?.saleBanner))
  const [loading, setLoading] = useState(!initialData)
  const [error, setError] = useState('')

  // Load the small, non-product data (categories/subcategories + site
  // content). Used on SPA-only routes where there is no prerendered
  // initialData. It never fetches the product catalog.
  async function loadSiteData() {
    setLoading(true)
    setError('')
    try {
      const [categoriesRes, subcatsRes, projectsRes, reelsRes, photosRes, articlesRes, saleBannerRes] = await Promise.all([
        fetch(`${API_BASE}/api/categories`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/subcategories`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/projects`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/reels`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/project-photos`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/articles`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/sale-banner`, { headers: apiHeaders() }),
      ])
      if (!categoriesRes.ok) {
        throw new Error(`Catalog API failed: ${categoriesRes.status}`)
      }
      const [categoriesJson, subcatsJson, projectsJson, reelsJson, photosJson, articlesJson, saleBannerJson] = await Promise.all([
        categoriesRes.json(),
        subcatsRes.ok ? subcatsRes.json() : Promise.resolve([]),
        projectsRes.ok ? projectsRes.json() : Promise.resolve([]),
        reelsRes.ok ? reelsRes.json() : Promise.resolve([]),
        photosRes.ok ? photosRes.json() : Promise.resolve([]),
        articlesRes.ok ? articlesRes.json() : Promise.resolve([]),
        saleBannerRes.ok ? saleBannerRes.json() : Promise.resolve(null),
      ])
      setCategories(Array.isArray(categoriesJson) ? categoriesJson : [])
      setSubcategories(Array.isArray(subcatsJson) ? subcatsJson : [])
      setProjects(Array.isArray(projectsJson) ? projectsJson : [])
      setReels(Array.isArray(reelsJson) ? reelsJson : [])
      setProjectPhotos(Array.isArray(photosJson) ? photosJson : [])
      setArticles(Array.isArray(articlesJson) ? articlesJson : [])
      setSaleBanner(normSaleBanner(saleBannerJson))
    } catch (err) {
      setCategories([])
      setSubcategories([])
      setError(err.message || 'Failed to load catalog')
    } finally {
      setLoading(false)
    }
  }

  // Refresh only categories/subcategories in the background (small).
  // Unlike the old refreshCatalog, this never touches the product list,
  // so it can never trigger a full-catalog download. A failed refresh
  // keeps the prerendered data instead of clearing it, and it never
  // touches the loading flag, so the first paint never flickers.
  async function refreshTaxonomy() {
    try {
      const [categoriesRes, subcatsRes] = await Promise.all([
        fetch(`${API_BASE}/api/categories`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/subcategories`, { headers: apiHeaders() }),
      ])
      if (!categoriesRes.ok) return
      const [categoriesJson, subcatsJson] = await Promise.all([
        categoriesRes.json(),
        subcatsRes.ok ? subcatsRes.json() : Promise.resolve(null),
      ])
      if (Array.isArray(categoriesJson)) setCategories(categoriesJson)
      if (Array.isArray(subcatsJson)) setSubcategories(subcatsJson)
    } catch {
      // Keep the prerendered taxonomy on failure.
    }
  }

  useEffect(() => {
    if (initialData) refreshTaxonomy()
    else loadSiteData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Refresh only the admin-managed site content (projects / reels / photos /
  // articles / sale banner) without touching the catalog loading state. Public
  // pages call this on mount so an admin edit shows up on the next page load
  // — no redeploy.
  async function refreshSiteContent() {
    try {
      const [projectsRes, reelsRes, photosRes, articlesRes, saleBannerRes] = await Promise.all([
        fetch(`${API_BASE}/api/projects`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/reels`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/project-photos`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/articles`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/sale-banner`, { headers: apiHeaders() }),
      ])
      const [projectsJson, reelsJson, photosJson, articlesJson, saleBannerJson] = await Promise.all([
        projectsRes.ok ? projectsRes.json() : Promise.resolve(null),
        reelsRes.ok ? reelsRes.json() : Promise.resolve(null),
        photosRes.ok ? photosRes.json() : Promise.resolve(null),
        articlesRes.ok ? articlesRes.json() : Promise.resolve(null),
        saleBannerRes.ok ? saleBannerRes.json() : Promise.resolve(null),
      ])
      if (Array.isArray(projectsJson)) setProjects(projectsJson)
      if (Array.isArray(reelsJson)) setReels(reelsJson)
      if (Array.isArray(photosJson)) setProjectPhotos(photosJson)
      if (Array.isArray(articlesJson)) setArticles(articlesJson)
      if (saleBannerJson && typeof saleBannerJson === 'object' && !Array.isArray(saleBannerJson)) setSaleBanner(normSaleBanner(saleBannerJson))
    } catch {
      // Keep the prerendered / default content on failure.
    }
  }

  const value = useMemo(
    () => ({ products, categories, subcategories, projects, reels, projectPhotos, articles, saleBanner, categoryStats, setCategoryStats, categoryCounts, subcategoryCounts, loading, error, reloadCatalog: loadSiteData, refreshCatalog: refreshTaxonomy, refreshSiteContent }),
    [products, categories, subcategories, projects, reels, projectPhotos, articles, saleBanner, categoryStats, categoryCounts, subcategoryCounts, loading, error],
  )

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
}

export function useCatalog() {
  const ctx = useContext(CatalogContext)
  if (!ctx) throw new Error('useCatalog must be used inside CatalogProvider')
  return ctx
}
