import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useCatalog } from '../context/CatalogContext'
import { metaForRoute } from '../lib/seo'
import { fetchProductBySlug } from '../lib/productApi'

function setMetaContent(selector, content) {
  const el = document.head.querySelector(selector)
  if (el) el.setAttribute('content', content)
}

function setJsonLd(jsonLd) {
  const id = 'seo-jsonld'
  let el = document.head.querySelector(`script#${id}[type="application/ld+json"]`)
  if (!jsonLd) {
    if (el) el.remove()
    return
  }
  if (!el) {
    el = document.createElement('script')
    el.id = id
    el.type = 'application/ld+json'
    document.head.appendChild(el)
  }
  el.textContent = JSON.stringify(jsonLd)
}

export default function SeoHead() {
  const { pathname } = useLocation()
  const { products, categories, subcategories, categoryCounts, subcategoryCounts } = useCatalog()
  // Lazy catalog (12/2026): the context only holds the per-page products,
  // so on a detail page reached by client-side navigation the product may
  // not be in `products` (e.g. it was on page 2 of a category). Fetch it
  // by slug so the tab title / meta tags stay correct instead of falling
  // back to 'Không tìm thấy sản phẩm'. (On a full page load the
  // prerendered product is already in `products`, so no fetch runs.)
  const [detailProduct, setDetailProduct] = useState(null)
  const detailSlug = pathname.startsWith('/san-pham/')
    ? pathname.slice('/san-pham/'.length).split('/')[0] : ''
  useEffect(() => {
    setDetailProduct(null)
    if (!detailSlug) return undefined
    if ((products || []).some((p) => p.slug === detailSlug)) return undefined
    const ctrl = new AbortController()
    fetchProductBySlug(detailSlug, ctrl.signal)
      .then((p) => { if (p) setDetailProduct(p) })
      .catch(() => {})
    return () => ctrl.abort()
  }, [detailSlug, products])
  const effectiveProducts = useMemo(() => {
    if (!detailProduct) return products
    if ((products || []).some((p) => p.slug === detailProduct.slug)) return products
    return [...(products || []), detailProduct]
  }, [products, detailProduct])
  const meta = useMemo(
    () =>
      metaForRoute(pathname, {
        products: effectiveProducts,
        categories,
        subcategories,
        categoryCounts,
        subcategoryCounts,
      }),
    [pathname, effectiveProducts, categories, subcategories, categoryCounts, subcategoryCounts],
  )

  useEffect(() => {
    document.title = meta.title

    let link = document.head.querySelector('link[rel="canonical"]')
    if (!link) {
      link = document.createElement('link')
      link.rel = 'canonical'
      document.head.appendChild(link)
    }
    link.setAttribute('href', meta.canonical)

    const descEl = document.head.querySelector('meta[name="description"]')
    if (descEl && meta.description) descEl.setAttribute('content', meta.description)

    const robotsEl = document.head.querySelector('meta[name="robots"]')
    if (robotsEl) robotsEl.setAttribute('content', meta.robots)

    setMetaContent('meta[property="og:url"]', meta.canonical)
    setMetaContent('meta[property="og:title"]', meta.title)
    setMetaContent('meta[property="og:type"]', meta.ogType)
    setMetaContent('meta[property="og:image"]', meta.ogImage)
    if (meta.description) {
      setMetaContent('meta[property="og:description"]', meta.description)
      setMetaContent('meta[name="twitter:title"]', meta.title)
      setMetaContent('meta[name="twitter:description"]', meta.description)
    }
    setMetaContent('meta[name="twitter:image"]', meta.ogImage)

    setJsonLd(meta.jsonLd)
  }, [meta])

  return null
}
