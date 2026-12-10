import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { minPriceNum } from '../lib/search'
import { displayPrice } from '../lib/price'
import { fetchProductPage, FETCH_DEBOUNCE_MS } from '../lib/productApi'
import { cloudinaryOptimized } from '../lib/cloudinary'

// Header search with live product suggestions. Used twice in Navbar:
// desktop (in the nav row) and mobile (expandable row under the nav).
// Lazy catalog (12/2026): suggestions come from the server search API
// (q + limit 6) instead of filtering the whole in-memory catalog, so the
// header never triggers a full-catalog download. Typed input is debounced
// 500ms (user decision) and superseded requests are cancelled.
export default function NavbarSearch({ className = '', autoFocus = false, onDone }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [suggestions, setSuggestions] = useState([])
  const wrapRef = useRef(null)
  const requestIdRef = useRef(0)

  useEffect(() => {
    const text = query.trim()
    if (!text) {
      setSuggestions([])
      return undefined
    }
    const reqId = ++requestIdRef.current
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      fetchProductPage({ q: text, limit: 6 }, ctrl.signal)
        .then((data) => {
          if (requestIdRef.current === reqId) setSuggestions(data.products)
        })
        .catch(() => {})
    }, FETCH_DEBOUNCE_MS)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [query])

  useEffect(() => {
    function handleClick(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  function goSearch() {
    const text = query.trim()
    if (!text) return
    setOpen(false)
    setQuery('')
    onDone?.()
    navigate(`/tim-kiem?q=${encodeURIComponent(text)}`)
  }

  function goProduct(slug) {
    setOpen(false)
    setQuery('')
    onDone?.()
    navigate(`/san-pham/${slug}`)
  }

  const showDropdown = open && query.trim().length > 0

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <form
        onSubmit={(e) => { e.preventDefault(); goSearch() }}
        className="flex items-center bg-gray-100 focus-within:bg-white focus-within:ring-2 focus-within:ring-primary/40 rounded-full overflow-hidden border border-gray-200 transition"
      >
        <input
          value={query}
          autoFocus={autoFocus}
          onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }}
          type="search"
          placeholder="Tìm máy lạnh, thương hiệu..."
          aria-label="Tìm kiếm sản phẩm"
          className="flex-1 min-w-0 bg-transparent px-4 py-2 text-sm outline-none placeholder:text-gray-400"
        />
        <button type="submit" aria-label="Tìm kiếm" className="px-3 text-gray-500 hover:text-primary transition-colors">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </button>
      </form>
      {showDropdown && suggestions.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden z-50">
          {suggestions.map((p) => {
            const img = (Array.isArray(p.images) && p.images[0]) || p.image
            return (
              <button
                key={p.slug}
                type="button"
                onClick={() => goProduct(p.slug)}
                className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-primary-light text-left transition-colors"
              >
                {img && <img src={cloudinaryOptimized(img, 200)} alt="" className="w-10 h-10 object-cover rounded-lg flex-shrink-0" loading="lazy" />}
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium text-gray-800 truncate">{p.name}</span>
                  <span className="block text-xs text-primary font-semibold">Từ {displayPrice({ ...p, priceNum: minPriceNum(p) })}</span>
                </span>
              </button>
            )
          })}
          <button
            type="button"
            onClick={goSearch}
            className="w-full text-center text-xs font-semibold text-primary py-2.5 bg-gray-50 hover:bg-primary-light transition-colors"
          >
            Xem tất cả kết quả cho &ldquo;{query.trim()}&rdquo;
          </button>
        </div>
      )}
      {showDropdown && suggestions.length === 0 && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-gray-100 z-50 px-4 py-3 text-sm text-gray-500">
          Không tìm thấy sản phẩm cho &ldquo;{query.trim()}&rdquo;.{' '}
          <button type="button" onClick={goSearch} className="text-primary font-semibold">
            Xem kết quả tìm kiếm
          </button>
        </div>
      )}
    </div>
  )
}
