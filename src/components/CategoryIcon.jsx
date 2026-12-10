// CategoryIcon — real inline SVG icons for the 6 parent categories
// (12/2026). Replaces the emoji stored in the category `icon` field
// (❄️ 🧊 🫧 📺 🏠 🔧), which looked AI-generated in the mobile menu.
// Style: Lucide-like — 24×24 viewBox, ~1.75px stroke, round caps/joins,
// fill="none" stroke="currentColor" so the icon inherits the menu text
// colour. Unknown slug renders nothing (never falls back to emoji).

const ICONS = {
  // Máy Lạnh — wall-mounted air-conditioner unit with airflow marks
  // (NOT a snowflake; an AC unit is more specific and professional).
  'may-lanh': (
    <>
      <rect x="2.5" y="5.5" width="19" height="9" rx="2" />
      <path d="M6 11h12" />
      <path d="M8.5 17.5v2.5" />
      <path d="M12 17.5v3" />
      <path d="M15.5 17.5v2.5" />
    </>
  ),
  // Tủ Lạnh — two-door refrigerator with a divider and two handles.
  'tu-lanh': (
    <>
      <rect x="6.5" y="2.5" width="11" height="19" rx="2" />
      <path d="M6.5 10h11" />
      <path d="M15 5.5v2" />
      <path d="M15 13.5v2.5" />
    </>
  ),
  // Máy Giặt — front-load washing machine with a circular door.
  'may-giat': (
    <>
      <rect x="3.5" y="3" width="17" height="18" rx="2" />
      <path d="M3.5 8h17" />
      <path d="M7 5.5h3.5" />
      <circle cx="12" cy="14.5" r="4.5" />
      <circle cx="12" cy="14.5" r="1.5" />
    </>
  ),
  // Tivi — TV screen with a stand.
  tivi: (
    <>
      <rect x="2.5" y="4" width="19" height="12.5" rx="2" />
      <path d="M12 16.5V20" />
      <path d="M8 20.5h8" />
    </>
  ),
  // Gia Dụng — house outline with roof and door.
  'gia-dung': (
    <>
      <path d="M3.5 10.5 12 3.5l8.5 7" />
      <path d="M5.5 9.5V20.5h13V9.5" />
      <path d="M10 20.5v-5h4v5" />
    </>
  ),
  // Dịch Vụ — wrench.
  'dich-vu': (
    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
  ),
}

export default function CategoryIcon({ slug, className = '' }) {
  const paths = ICONS[slug]
  if (!paths) return null
  return (
    <svg
      className={`inline-block h-5 w-5 shrink-0 align-middle ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths}
    </svg>
  )
}
