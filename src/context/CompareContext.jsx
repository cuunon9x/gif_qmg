import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useCatalog } from './CatalogContext'
import { parentSlugOfProduct } from '../lib/subcategory'

// Compare list (FPT Shop style), persisted in localStorage so it
// survives navigation, reloads and new tabs.
//
// An item is { slug, variantId, parent }:
// - slug / variantId pick the product AND which variant the column
//   compares (price + structured specs). The default variant when
//   adding from a card is the cheapest variant (usually 1HP); from a
//   detail page it is the variant currently selected there.
// - parent is the product's PARENT category slug (e.g. 'may-lanh'),
//   derived from the subcategory (product.category is the subcategory
//   int id like 3 — its parentSlug in subcategories is the parent
//   category). Only products of the same parent category can be
//   compared together — an AC and a TV have nothing in common.
//
// Rules (same as FPT): at most 3 products, at least 2 to open the
// compare page. Adding a 4th (or a product of a different category)
// does not add it — the tray shows a toast explaining why.

const STORAGE_KEY = 'qmg_compare'
export const COMPARE_MAX = 3
export const COMPARE_MIN = 2

const CompareContext = createContext(null)

function readStored() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((it) => it && typeof it.slug === 'string' && it.slug)
      .map((it) => ({ slug: it.slug, variantId: it.variantId || '', parent: it.parent || '' }))
      .slice(0, COMPARE_MAX)
  } catch {
    return []
  }
}

export function CompareProvider({ children }) {
  const [items, setItemsState] = useState(readStored)
  const [notice, setNotice] = useState(null)
  // CompareProvider must sit inside CatalogProvider: the parent
  // category of a product comes from its subcategory's parentSlug.
  const { subcategories } = useCatalog()

  // Parent category slug of a product ('may-lanh', 'tivi', ...), or ''
  // while the catalog is still loading. product.category is the
  // subcategory int id (or the old slug) — parentSlugOfProduct matches
  // either form.
  const parentOf = useCallback((product) => {
    return parentSlugOfProduct(subcategories, product)
  }, [subcategories])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    } catch {
      // storage full / private mode — the list just won't persist
    }
  }, [items])

  const flash = useCallback((text) => {
    setNotice({ text, key: Date.now() })
  }, [])

  // Auto-hide the toast after a few seconds.
  useEffect(() => {
    if (!notice) return undefined
    const t = setTimeout(() => setNotice(null), 2600)
    return () => clearTimeout(t)
  }, [notice])

  const has = useCallback((slug) => items.some((it) => it.slug === slug), [items])

  const add = useCallback((product, variantId = '') => {
    const slug = product?.slug
    if (!slug) return 'ignored'
    const parent = parentOf(product)
    const next = { slug, variantId: variantId || '', parent }
    const current = readStored()
    if (current.some((it) => it.slug === slug)) return 'already'
    if (current.length > 0 && current[0].parent && parent && current[0].parent !== parent) {
      flash('Chỉ so sánh được các sản phẩm cùng loại (cùng danh mục).')
      return 'different-category'
    }
    if (current.length >= COMPARE_MAX) {
      flash('Vui lòng xóa bớt sản phẩm để tiếp tục so sánh!')
      return 'full'
    }
    setItemsState([...current, next])
    return 'added'
  }, [flash, parentOf])

  const remove = useCallback((slug) => {
    setItemsState((prev) => prev.filter((it) => it.slug !== slug))
  }, [])

  const toggle = useCallback((product, variantId = '') => {
    if (!product?.slug) return
    if (has(product.slug)) {
      remove(product.slug)
      return
    }
    add(product, variantId)
  }, [has, remove, add])

  const clear = useCallback(() => setItemsState([]), [])

  // Replace the whole list (used by the compare page to sync from its
  // ?sp= URL, so a shared link rebuilds the tray).
  const setItems = useCallback((next) => {
    setItemsState(Array.isArray(next) ? next.slice(0, COMPARE_MAX) : [])
  }, [])

  const value = useMemo(() => ({
    items, has, add, remove, toggle, clear, setItems, notice, flash,
  }), [items, has, add, remove, toggle, clear, setItems, notice, flash])

  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
}

export function useCompare() {
  const ctx = useContext(CompareContext)
  if (!ctx) throw new Error('useCompare must be used within CompareProvider')
  return ctx
}

// The variant a card adds by default: the cheapest priced variant
// (usually the smallest capacity, e.g. 1HP), else the first variant.
export function defaultCompareVariantId(product) {
  const variants = Array.isArray(product?.variants) ? product.variants : []
  if (!variants.length) return ''
  const priced = variants.filter((v) => Number(v?.priceNum) > 0)
  const pick = priced.length
    ? priced.reduce((a, b) => (Number(a.priceNum) <= Number(b.priceNum) ? a : b))
    : variants[0]
  return pick?.id || ''
}

// "?sp=slug:variantId-vs-slug:variantId" — the shareable compare URL
// (same shape as FPT's /so-sanh-san-pham?sp=...).
export function compareUrl(items) {
  const parts = items.map((it) => (it.variantId ? `${it.slug}:${it.variantId}` : it.slug))
  return `/so-sanh?sp=${parts.join('-vs-')}`
}

export function parseCompareParam(sp) {
  if (!sp) return []
  return sp
    .split('-vs-')
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const idx = chunk.lastIndexOf(':')
      if (idx <= 0) return { slug: chunk, variantId: '' }
      return { slug: chunk.slice(0, idx), variantId: chunk.slice(idx + 1) }
    })
}
