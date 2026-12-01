import { useState } from 'react'
import { BANDS } from '../lib/categoryFilters'

/**
 * Filter groups shared by the desktop sidebar and the mobile sheet
 * (Festivo's FilterControls pattern): Hãng · Mức giá · Công suất · Inverter.
 * Each group is a collapsible accordion, open by default. `values` is the
 * URL-derived filter state ({ sort, brand, band, hp, inverter }) and
 * `update` writes a patch of it. `idPrefix` ("d" / "m") keeps the radio
 * groups distinct when sidebar and sheet are mounted at once.
 */
export default function CategoryFilterGroups({ values, update, brands, hpOptions, showBrand, showInverter, idPrefix }) {
  return (
    <div className="flex flex-col">
      {showBrand && brands.length > 0 && (
        <Group title="Hãng">
          <OptionList
            name={`${idPrefix}-brand`}
            options={[{ id: 'all', label: 'Tất cả hãng' }, ...brands]}
            value={values.brand}
            onChange={(v) => update({ brand: v })}
          />
        </Group>
      )}
      <Group title="Mức giá">
        <OptionList
          name={`${idPrefix}-price`}
          options={BANDS}
          value={values.band}
          onChange={(v) => update({ band: v })}
        />
      </Group>
      {hpOptions.length > 0 && (
        <Group title="Công suất">
          <OptionList
            name={`${idPrefix}-hp`}
            options={[{ id: 'all', label: 'Mọi công suất' }, ...hpOptions]}
            value={values.hp}
            onChange={(v) => update({ hp: v })}
          />
        </Group>
      )}
      {showInverter && (
        <div className="border-t border-gray-100 py-3">
          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={values.inverter}
              onChange={(e) => update({ inverter: e.target.checked })}
              className="h-5 w-5 shrink-0 accent-primary"
            />
            <span>Chỉ máy Inverter</span>
          </label>
        </div>
      )}
    </div>
  )
}

function Group({ title, children }) {
  const [isOpen, setIsOpen] = useState(true)
  return (
    <div className="border-t border-gray-100 py-2">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="flex min-h-11 w-full items-center justify-between border-0 bg-transparent p-0 text-left text-[15px] font-medium text-gray-800"
      >
        {title}
        <span aria-hidden="true" className={`text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}>
          ⌄
        </span>
      </button>
      {isOpen && <div className="pb-2">{children}</div>}
    </div>
  )
}

function OptionList({ name, options, value, onChange }) {
  return (
    <div className="flex flex-col gap-0.5">
      {options.map((o) => (
        <label key={o.id} className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm text-gray-700">
          <input
            type="radio"
            name={name}
            checked={value === o.id}
            onChange={() => onChange(o.id)}
            className="h-5 w-5 shrink-0 accent-primary"
          />
          <OptionContent option={o} />
        </label>
      ))}
    </div>
  )
}

/**
 * One filter option's label: a brand logo image when the option has one
 * (subcategory `image`, uploaded in /admin/categories), the text label
 * otherwise. A broken logo falls back to text so the row never goes blank.
 */
function OptionContent({ option: o }) {
  const [imgError, setImgError] = useState(false)
  if (o.image && !imgError) {
    return (
      <span className="flex min-w-0 items-center">
        <img
          src={o.image}
          alt={o.label}
          loading="lazy"
          onError={() => setImgError(true)}
          className="h-6 max-w-[140px] object-contain"
        />
        {o.count !== undefined && <span className="ml-1.5 shrink-0 text-gray-400">({o.count})</span>}
      </span>
    )
  }
  return (
    <span className="min-w-0">
      {o.label}
      {o.count !== undefined && <span className="text-gray-400"> ({o.count})</span>}
    </span>
  )
}
