// Shared sale-banner color themes: the section background behind the banner
// plus the frame's left panel, as one coordinated pair. The key is what is
// stored in sale_banners/current.theme (admin picks it in /admin/sale-banner).
// All gradient class strings are literal so Tailwind can see them — never
// build these class names dynamically.
export const SALE_BANNER_THEMES = {
  red: {
    label: 'Đỏ cam',
    swatch: 'bg-gradient-to-br from-red-600 to-amber-500',
    section: 'bg-gradient-to-br from-red-600 via-red-500 to-amber-500',
    panel: 'bg-gradient-to-br from-red-800 via-red-700 to-red-600',
  },
  blue: {
    label: 'Xanh dương',
    swatch: 'bg-gradient-to-br from-[#0057A8] to-[#2E9BE6]',
    section: 'bg-gradient-to-br from-[#004A8F] via-[#0057A8] to-[#2E9BE6]',
    panel: 'bg-gradient-to-br from-[#062A52] via-[#0A3A6B] to-[#0057A8]',
  },
  green: {
    label: 'Xanh lá',
    swatch: 'bg-gradient-to-br from-green-700 to-lime-500',
    section: 'bg-gradient-to-br from-green-700 via-green-600 to-lime-500',
    panel: 'bg-gradient-to-br from-green-900 via-green-800 to-green-700',
  },
  dark: {
    label: 'Đen than',
    swatch: 'bg-gradient-to-br from-gray-900 to-gray-600',
    section: 'bg-gradient-to-br from-gray-900 via-gray-800 to-gray-700',
    panel: 'bg-gradient-to-br from-black via-gray-900 to-gray-800',
  },
}

export const SALE_BANNER_THEME_KEYS = Object.keys(SALE_BANNER_THEMES)

// Unknown or missing theme falls back to red (the original look).
export function saleBannerTheme(theme) {
  return SALE_BANNER_THEMES[theme] || SALE_BANNER_THEMES.red
}
