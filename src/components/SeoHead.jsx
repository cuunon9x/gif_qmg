import { useEffect, useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { useCatalog } from '../context/CatalogContext'
import { metaForRoute } from '../lib/seo'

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
  const { products, categories, subcategories } = useCatalog()
  const meta = useMemo(
    () => metaForRoute(pathname, { products, categories, subcategories }),
    [pathname, products, categories, subcategories],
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
