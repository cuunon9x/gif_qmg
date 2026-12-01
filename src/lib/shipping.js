// Shipping policy (single source of truth, shared by checkout + admin):
// free delivery inside TP. Hồ Chí Minh; everywhere else the fee follows the
// carrier and is quoted when the order is confirmed ("Báo sau").

export const PROVINCES = [
  'TP. Hồ Chí Minh',
  'An Giang', 'Bà Rịa – Vũng Tàu', 'Bắc Giang', 'Bắc Kạn', 'Bạc Liêu',
  'Bắc Ninh', 'Bến Tre', 'Bình Định', 'Bình Dương', 'Bình Phước',
  'Bình Thuận', 'Cà Mau', 'Cần Thơ', 'Cao Bằng', 'Đà Nẵng', 'Đắk Lắk',
  'Đắk Nông', 'Điện Biên', 'Đồng Nai', 'Đồng Tháp', 'Gia Lai', 'Hà Giang',
  'Hà Nam', 'Hà Nội', 'Hà Tĩnh', 'Hải Dương', 'Hải Phòng', 'Hậu Giang',
  'Hòa Bình', 'Hưng Yên', 'Khánh Hòa', 'Kiên Giang', 'Kon Tum', 'Lai Châu',
  'Lâm Đồng', 'Lạng Sơn', 'Lào Cai', 'Long An', 'Nam Định', 'Nghệ An',
  'Ninh Bình', 'Ninh Thuận', 'Phú Thọ', 'Phú Yên', 'Quảng Bình',
  'Quảng Nam', 'Quảng Ngãi', 'Quảng Ninh', 'Quảng Trị', 'Sóc Trăng',
  'Sơn La', 'Tây Ninh', 'Thái Bình', 'Thái Nguyên', 'Thanh Hóa',
  'Thừa Thiên Huế', 'Tiền Giang', 'Trà Vinh', 'Tuyên Quang', 'Vĩnh Long',
  'Vĩnh Phúc', 'Yên Bái',
]

// Accepted spellings of TP. Hồ Chí Minh (normalized: lowercase, no diacritics).
const HCMC_ALIASES = new Set([
  'tp. ho chi minh', 'ho chi minh', 'thanh pho ho chi minh', 'tphcm', 'hcm',
  'sai gon', 'saigon', 'tp hcm', 'thanh pho hcm',
])

export function normProvince(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim()
}

export function isFreeShipProvince(province) {
  return HCMC_ALIASES.has(normProvince(province))
}

// { province, freeShip, label, note } — label is what the checkout shows.
export function shippingInfo(province) {
  const p = String(province || '').trim()
  const freeShip = isFreeShipProvince(p)
  return {
    province: p,
    freeShip,
    label: freeShip ? 'Miễn phí' : 'Báo sau',
    note: freeShip
      ? 'Miễn phí vận chuyển khu vực TP. Hồ Chí Minh'
      : 'Phí vận chuyển theo đơn vị giao hàng, nhân viên sẽ báo lại khi xác nhận đơn',
  }
}
