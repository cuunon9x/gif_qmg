import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { SORTS } from '../lib/categoryFilters'
import CategoryFilterGroups from './CategoryFilterGroups'

/**
 * Mobile filter sheet, after the Festivo Home pattern (<1024px):
 * a "Sort & Filter" button is rendered by the parent; this sheet slides up
 * from the bottom with the sort select + filter accordions and a sticky
 * footer ("Xóa lọc" + "Xem N sản phẩm"). Filter changes apply instantly
 * (the parent writes them to the URL); the footer button only closes.
 * Rendered in a portal so no page ancestor can re-anchor it.
 */
export default function CategoryFilterSheet({
  open,
  onClose,
  values,
  update,
  clearAll,
  hpOptions,
  showInverter,
  areaOptions,
  showArea,
  resultCount,
}) {
  const [visible, setVisible] = useState(false)
  const [rendered, setRendered] = useState(false)
  const closeRef = useRef(null)

  useEffect(() => {
    if (open) {
      setRendered(true)
      const raf = requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)))
      return () => cancelAnimationFrame(raf)
    }
    setVisible(false)
    const t = setTimeout(() => setRendered(false), 200)
    return () => clearTimeout(t)
  }, [open ])

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!rendered) return null

  return createPortal(
    <div className="fixed inset-0 z-50 lg:hidden">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Đóng bộ lọc"
        onClick={onClose}
        className={`absolute inset-0 border-0 bg-black/45 transition-opacity duration-200 ${visible ? 'opacity-100' : 'opacity-0'}`}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sắp xếp và lọc"
        className={`absolute inset-x-0 bottom-0 flex max-h-[85vh] max-h-[85dvh] flex-col rounded-t-2xl bg-white transition-transform duration-200 ${visible ? 'translate-y-0' : 'translate-y-full'}`}
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded bg-gray-300" aria-hidden="true" />
        <div className="flex items-center justify-between px-4 pt-1">
          <h2 className="m-0 text-xl font-bold text-gray-800">Sắp xếp &amp; Lọc</h2>
          <button
            ref={closeRef}
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full border-0 bg-gray-100 text-lg text-gray-600"
          >
            ×
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 pb-4">
          <div className="py-3">
            <label htmlFor="m-sort" className="flex items-center gap-2 text-sm text-gray-700">
              <span className="shrink-0 font-medium">Sắp xếp:</span>
              {/* 16px on touch screens: iOS Safari zooms the page when a form control is smaller. */}
              <select
                id="m-sort"
                value={values.sort}
                onChange={(e) => update({ sort: e.target.value })}
                className="h-11 min-w-0 flex-1 rounded-full border border-gray-300 bg-white px-4 text-base text-gray-800"
              >
                {SORTS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <CategoryFilterGroups
            values={values}
            update={update}
            hpOptions={hpOptions}
            showInverter={showInverter}
            areaOptions={areaOptions}
            showArea={showArea}
            idPrefix="m"
          />
        </div>
        <div className="flex gap-3 border-t border-gray-100 px-4 pt-3" style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom))' }}>
          <button
            type="button"
            onClick={clearAll}
            className="h-[52px] flex-1 rounded-full border border-gray-800 bg-white text-[13px] font-bold uppercase tracking-wide text-gray-800"
          >
            Xóa lọc
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-[52px] flex-[2] items-center justify-center rounded-full border-0 bg-primary text-[13px] font-bold uppercase tracking-wide text-white"
          >
            Xem {resultCount} sản phẩm
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

