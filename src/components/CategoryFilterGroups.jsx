import { useState } from 'react'
import { BANDS } from '../lib/categoryFilters'

/**
 * Filter groups shared by the desktop sidebar and the mobile sheet
 * (Festivo's FilterControls pattern): Mức giá · Khoảng giá · Công suất ·
 * Diện tích phòng (máy lạnh only) · Inverter.
 * (The Hãng group was removed 2026-12-01: brands moved to a top logo row
 * on the category page, kiểu FPT Shop, instead of a filter group.)
 * Each group is a collapsible accordion, open by default. `values` is the
 * URL-derived filter state ({ sort, band, min, max, hp, area, inverter })
 * and `update` writes a patch of it. `idPrefix` ("d" / "m") keeps the radio
 * groups distinct when sidebar and sheet are mounted at once.
 * `areaOptions` is the data-derived list of room-area buckets present in
 * the category; the group only renders when `showArea` (may-lanh) is set.
 */
export default function CategoryFilterGroups({ values, update, hpOptions, showInverter, areaOptions = [], showArea, idPrefix }) {
  return (
    <div className="flex flex-col">
      <Group title="Mức giá">
        <OptionList
          name={`${idPrefix}-price`}
          options={BANDS}
          value={values.band}
          onChange={(v) => update({ band: v })}
        />
      </Group>
      <Group title="Khoảng giá">
        <div className="flex items-center gap-2 pb-1">
          <input
            type="number"
            inputMode="numeric"
            min="0"
            step="100000"
            value={values.min}
            onChange={(e) => update({ min: e.target.value })}
            placeholder="Từ"
            aria-label="Giá thấp nhất (VNĐ)"
            className="h-10 min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 text-base text-gray-800"
          />
          <span aria-hidden="true" className="shrink-0 text-gray-400">–</span>
          <input
            type="number"
            inputMode="numeric"
            min="0"
            step="100000"
            value={values.max}
            onChange={(e) => update({ max: e.target.value })}
            placeholder="Đến"
            aria-label="Giá cao nhất (VNĐ)"
            className="h-10 min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 text-base text-gray-800"
          />
        </div>
        <p className="m-0 text-xs text-gray-400">Nhập giá theo VNĐ, ví dụ 5000000. Kết hợp với mức giá ở trên.</p>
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
      {showArea && areaOptions.length > 0 && (
        <Group title="Diện tích phòng">
          <OptionList
            name={`${idPrefix}-area`}
            options={[{ id: 'all', label: 'Mọi diện tích' }, ...areaOptions]}
            value={values.area}
            onChange={(v) => update({ area: v })}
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
          <span className="min-w-0">{o.label}</span>
        </label>
      ))}
    </div>
  )
}
