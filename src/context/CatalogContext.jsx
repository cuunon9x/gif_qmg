import { createContext, useContext, useEffect, useMemo, useState } from 'react'

const API_BASE = import.meta.env.VITE_API_URL || 'https://api.dienmayqmg.com'

function apiHeaders(extra = {}) {
  return {
    ...extra,
  }
}

const CatalogContext = createContext(null)

export function CatalogProvider({ children, initialData }) {
  const [products, setProducts] = useState(initialData?.products ?? [])
  const [categories, setCategories] = useState(initialData?.categories ?? [])
  const [subcategories, setSubcategories] = useState(initialData?.subcategories ?? [])
  // Site content managed in the admin (projects, homepage reels, project photos, articles, sale banner)
  const [projects, setProjects] = useState(initialData?.projects ?? [])
  const [reels, setReels] = useState(initialData?.reels ?? [])
  const [projectPhotos, setProjectPhotos] = useState(initialData?.projectPhotos ?? [])
  const [articles, setArticles] = useState(initialData?.articles ?? [])
  const SALE_BANNER_DEFAULT = { active: false, image: '', title: '', subtitle: '', ctaText: '', ctaLink: '' }
  function normSaleBanner(v) {
    return v && typeof v === 'object' && !Array.isArray(v) ? { ...SALE_BANNER_DEFAULT, ...v } : SALE_BANNER_DEFAULT
  }
  const [saleBanner, setSaleBanner] = useState(normSaleBanner(initialData?.saleBanner))
  const [loading, setLoading] = useState(!initialData)
  const [error, setError] = useState('')

  async function loadCatalog() {
    setLoading(true)
    setError('')
    try {
      const [productsRes, categoriesRes, subcatsRes, projectsRes, reelsRes, photosRes, articlesRes, saleBannerRes] = await Promise.all([
        fetch(`${API_BASE}/api/products`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/categories`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/subcategories`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/projects`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/reels`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/project-photos`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/articles`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/sale-banner`, { headers: apiHeaders() }),
      ])
      if (!productsRes.ok || !categoriesRes.ok) {
        throw new Error(`Catalog API failed: ${productsRes.status}/${categoriesRes.status}`)
      }
      const [productsJson, categoriesJson, subcatsJson, projectsJson, reelsJson, photosJson, articlesJson, saleBannerJson] = await Promise.all([
        productsRes.json(),
        categoriesRes.json(),
        subcatsRes.ok ? subcatsRes.json() : Promise.resolve([]),
        projectsRes.ok ? projectsRes.json() : Promise.resolve([]),
        reelsRes.ok ? reelsRes.json() : Promise.resolve([]),
        photosRes.ok ? photosRes.json() : Promise.resolve([]),
        articlesRes.ok ? articlesRes.json() : Promise.resolve([]),
        saleBannerRes.ok ? saleBannerRes.json() : Promise.resolve(null),
      ])
      setProducts(Array.isArray(productsJson) ? productsJson : [])
      setCategories(Array.isArray(categoriesJson) ? categoriesJson : [])
      setSubcategories(Array.isArray(subcatsJson) ? subcatsJson : [])
      setProjects(Array.isArray(projectsJson) ? projectsJson : [])
      setReels(Array.isArray(reelsJson) ? reelsJson : [])
      setProjectPhotos(Array.isArray(photosJson) ? photosJson : [])
      setArticles(Array.isArray(articlesJson) ? articlesJson : [])
      setSaleBanner(normSaleBanner(saleBannerJson))
    } catch (err) {
      setProducts([])
      setCategories([])
      setSubcategories([])
      setError(err.message || 'Failed to load catalog')
    } finally {
      setLoading(false)
    }
  }

  // Refresh only the prerender-only catalog data (products / categories /
  // subcategories) in the background. Unlike loadCatalog, a failed refresh
  // keeps the prerendered data instead of clearing it, and it never touches
  // the loading flag, so the first paint never flickers. Public pages get
  // fresh prices/stock on every load — no redeploy needed after an admin edit.
  async function refreshCatalog() {
    try {
      const [productsRes, categoriesRes, subcatsRes] = await Promise.all([
        fetch(`${API_BASE}/api/products`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/categories`, { headers: apiHeaders() }),
        fetch(`${API_BASE}/api/subcategories`, { headers: apiHeaders() }),
      ])
      if (!productsRes.ok || !categoriesRes.ok) return
      const [productsJson, categoriesJson, subcatsJson] = await Promise.all([
        productsRes.json(),
        categoriesRes.json(),
        subcatsRes.ok ? subcatsRes.json() : Promise.resolve(null),
      ])
      if (Array.isArray(productsJson)) setProducts(productsJson)
      if (Array.isArray(categoriesJson)) setCategories(categoriesJson)
      if (Array.isArray(subcatsJson)) setSubcategories(subcatsJson)
    } catch {
      // Keep the prerendered catalog on failure.
    }
  }

  useEffect(() => {
    if (initialData) refreshCatalog()
    else loadCatalog()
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
    () => ({ products, categories, subcategories, projects, reels, projectPhotos, articles, saleBanner, loading, error, reloadCatalog: loadCatalog, refreshCatalog, refreshSiteContent }),
    [products, categories, subcategories, projects, reels, projectPhotos, articles, saleBanner, loading, error],
  )

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
}

export function useCatalog() {
  const ctx = useContext(CatalogContext)
  if (!ctx) throw new Error('useCatalog must be used inside CatalogProvider')
  return ctx
}
