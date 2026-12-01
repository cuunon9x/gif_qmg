import { Link } from 'react-router-dom'

// Ảnh hero: phòng khách thật với máy lạnh treo tường, không chữ trong ảnh.
// Hotlink từ CDN Photon (WordPress) — đã kiểm chứng tải được với referer
// dienmayqmg.com; sau này có ảnh thi công thật của shop thì thay bằng ảnh
// đó (up lên Cloudinary cho bền).
const HERO_IMAGE =
  'https://i0.wp.com/optimpro.co.uk/wp-content/uploads/2026/07/mitsubishi-electric-aircon-review-featured.webp?w=1536&ssl=1'

const STATS = [
  { value: '10+', label: 'Năm kinh nghiệm' },
  { value: '500+', label: 'Công trình hoàn thành' },
  { value: '100%', label: 'Thiết bị chính hãng' },
  { value: '5–15 phút', label: 'Phản hồi tư vấn' },
]

export default function Hero() {
  return (
    <>
      <section className="relative w-full overflow-hidden bg-[#071E33] pt-[72px]">
        <div className="mx-auto grid w-full max-w-7xl lg:grid-cols-[45%_55%]">
          {/* Trái: chữ trên nền xanh đậm */}
          <div className="relative flex flex-col justify-center px-4 py-10 sm:px-6 sm:py-14 md:px-8 lg:px-10">
            <span className="hero-badge mb-4 inline-block w-fit rounded-full bg-amber-400/15 px-3 py-1.5 text-xs font-bold tracking-wide text-amber-300">
              Ưu đãi tháng 12
            </span>
            <h1 className="hero-title mb-4 text-3xl font-extrabold leading-tight text-white sm:text-4xl lg:text-[2.75rem]">
              Máy Lạnh Inverter
              <br />
              <span className="text-amber-400">Giảm Đến 11%</span>
            </h1>
            <p className="hero-sub mb-6 max-w-md text-sm leading-relaxed text-gray-300 sm:text-base">
              Chính hãng Daikin, Mitsubishi, Panasonic, Toshiba, Midea — giá từ 6.050.000đ.
              Miễn phí vận chuyển tại TP.HCM, bảo hành chính hãng, khảo sát và lắp đặt chuyên nghiệp.
            </p>
            <div className="hero-cta flex flex-wrap gap-3">
              <Link
                to="/may-lanh"
                className="rounded-full bg-primary px-6 py-2.5 text-sm font-bold text-white shadow-lg transition-colors hover:bg-primary-dark sm:px-7 sm:py-3"
              >
                Xem Máy Lạnh
              </Link>
              <a
                href="#lien-he"
                className="rounded-full border border-white/30 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 sm:px-7 sm:py-3"
              >
                Nhận Báo Giá Miễn Phí
              </a>
            </div>
            <p className="mt-6 text-[11px] leading-relaxed text-gray-400 sm:text-xs">
              <span className="font-semibold text-white">MST:</span> 3703185328
              <span className="mx-2 text-white/30">•</span>
              Bình Dương
              <span className="mx-2 text-white/30">•</span>
              Phản hồi 5–15 phút (7h30–20h)
            </p>
          </div>

          {/* Phải: ảnh thật, không chữ trong ảnh */}
          <div className="relative min-h-[240px] sm:min-h-[320px] lg:min-h-full">
            <img
              src={HERO_IMAGE}
              alt="Máy lạnh treo tường trong phòng khách"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Dải số liệu — tách khỏi hero thành strip trắng */}
      <div className="w-full border-b border-gray-100 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 py-5 sm:px-6 md:grid-cols-4 md:px-8 lg:px-10">
          {STATS.map((s, i) => (
            <div key={s.label} className={`stat-pop delay-${i + 1} text-center`}>
              <div className="text-xl font-extrabold text-primary sm:text-2xl">{s.value}</div>
              <div className="mt-0.5 text-[11px] text-gray-500 sm:text-xs">{s.label}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
