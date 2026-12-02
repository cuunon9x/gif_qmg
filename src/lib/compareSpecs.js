// Structured spec fields for product comparison (FPT-style).
//
// Two levels, mirroring how the data actually varies:
// - SHARED_SPEC_FIELDS live on the product (sharedSpecs): the same for
//   every variant of that product (gas type, origin, warranty...).
// - VARIANT_SPEC_FIELDS live on each variant (structuredSpecs): they
//   depend on the capacity (BTU, room area, model code...).
//
// All values are plain strings so entry can keep units and ranges
// ("15-20 m2", "25-38 dB"). Empty = not entered yet; the comparison
// table shows a blank cell for it. Nothing here invents values — the
// admin enters real numbers from the catalogue / nameplate.
//
// This is the single source of truth for the field set: the admin form
// (AdminProductsPage) renders inputs from it, and the comparison page
// will render its table rows from it.
//
// IMPORTANT (02/12/2026): these fields are AIR-CONDITIONER specific.
// Other product types (TV, fridge, washer, home appliances) MUST get
// their own field set — never reuse the AC fields for them. Field sets
// are registered per parent category in SPEC_FIELD_SETS below; the admin
// form looks the set up by the product's parent category
// (getSpecFields), so a TV product simply shows no structured-spec
// section until its own set is defined.

export const SHARED_SPEC_FIELDS = [
  { key: 'type', label: 'Loại máy', placeholder: 'Máy lạnh Inverter 1 chiều' },
  { key: 'gas', label: 'Loại gas', placeholder: 'R32' },
  { key: 'origin', label: 'Xuất xứ', placeholder: 'Malaysia' },
  { key: 'warranty', label: 'Bảo hành', placeholder: '12 tháng' },
  { key: 'inverterTech', label: 'Công nghệ tiết kiệm điện', placeholder: 'Inverter' },
]

export const VARIANT_SPEC_FIELDS = [
  { key: 'model', label: 'Model', placeholder: 'CU/CS-N09AKH-8' },
  { key: 'btu', label: 'Công suất làm lạnh (BTU)', placeholder: '9.040' },
  { key: 'roomArea', label: 'Diện tích sử dụng', placeholder: 'Dưới 15 m²' },
  { key: 'power', label: 'Công suất tiêu thụ điện', placeholder: '0,82 kW' },
  { key: 'noise', label: 'Độ ồn dàn lạnh', placeholder: '25–38 dB' },
  { key: 'sizeIndoor', label: 'Kích thước dàn lạnh', placeholder: '779 × 290 × 209 mm' },
  { key: 'sizeOutdoor', label: 'Kích thước dàn nóng', placeholder: '780 × 542 × 290 mm' },
]

// Field sets by parent-category slug. Add one entry per product type
// when that type gets structured specs (e.g. 'tivi', 'tu-lanh',
// 'may-giat', 'gia-dung'); a category with no entry gets no
// structured-spec fields in the admin form and no spec rows in the
// comparison table.
export const SPEC_FIELD_SETS = {
  'may-lanh': { shared: SHARED_SPEC_FIELDS, variant: VARIANT_SPEC_FIELDS },
}

// Field set for a product's parent category ('may-lanh', 'tivi', ...).
// Returns { shared: [], variant: [] } for categories without a set.
export function getSpecFields(parentSlug) {
  return SPEC_FIELD_SETS[parentSlug] || { shared: [], variant: [] }
}

// Keep only non-empty trimmed strings, limited to the known fields,
// so Firestore stores exactly what was entered and nothing else.
export function cleanSpecValues(obj, fields) {
  const out = {}
  if (!obj || typeof obj !== 'object') return out
  for (const f of fields) {
    const v = String(obj[f.key] ?? '').trim()
    if (v) out[f.key] = v
  }
  return out
}
