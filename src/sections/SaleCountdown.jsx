import ProductCard from '../components/ProductCard'
import { useCatalog } from '../context/CatalogContext'
import { saleInfo } from '../lib/search'
import { useWeekCountdown, pad2 } from '../hooks/useWeekCountdown'

export default function SaleCountdown() {
  const { products, loading, saleBanner } = useCatalog()
  const { days, hours, mins, secs, mounted } = useWeekCountdown()

  const saleProducts = products
    .filter((p) => saleInfo(p).discount > 0)
    .sort((a, b) => saleInfo(b).discount - saleInfo(a).discount)

  if (loading || saleProducts.length === 0) return null

  const units = [
    { value: days, label: 'Ngày' },
    { value: hours, label: 'Giờ' },
    { value: mins, label: 'Phút' },
    { value: secs, label: 'Giây' },
  ]

  const countdown = (
    <div className="flex items-center gap-2" aria-label="Thời gian còn lại của đợt khuyến mãi">
      {units.map((u) => (
        <div key={u.label} className="text-center">
          <div className="bg-black/30 rounded-xl px-3 py-2 text-xl md:text-2xl font-extrabold tabular-nums min-w-[52px]">
            {mounted ? pad2(u.value) : '--'}
          </div>
          <div className="text-[11px] mt-1 text-white/80">{u.label}</div>
        </div>
      ))}
    </div>
  )

  // Campaign set by the admin in /admin/sale-banner (image + title +
  // subtitle + CTA). When none is active, fall back to the default header.
  const campaign = saleBanner && typeof saleBanner === 'object' && saleBanner.active ? saleBanner : null

  return (
    <section className="py-12 bg-gradient-to-br from-red-600 via-red-500 to-amber-500 text-white">
      <div className="max-w-7xl mx-auto px-4">
        {campaign ? (
          <div className="relative rounded-2xl overflow-hidden mb-6 min-h-[240px] sm:min-h-[300px] flex items-end shadow-lg">
            {campaign.image ? (
              <img src={campaign.image} alt={campaign.title || 'Khuyến mãi'} className="absolute inset-0 w-full h-full object-cover" />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-red-700 via-red-600 to-amber-500" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
            <div className="relative w-full p-5 sm:p-8 flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <span className="font-semibold text-xs uppercase tracking-widest text-amber-200">Khuyến mãi có hạn</span>
                <h2 className="text-2xl md:text-4xl font-bold mt-1">{campaign.title || 'Ưu đãi đặc biệt'}</h2>
                {campaign.subtitle && <p className="text-white/85 text-sm mt-1">{campaign.subtitle}</p>}
                {campaign.ctaText && campaign.ctaLink && (
                  <a href={campaign.ctaLink} className="inline-block mt-3 bg-amber-400 text-red-900 font-bold px-5 py-2 rounded-lg text-sm hover:bg-amber-300 transition-colors">
                    {campaign.ctaText}
                  </a>
                )}
              </div>
              {countdown}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <span className="font-semibold text-xs uppercase tracking-widest text-amber-200">Khuyến mãi có hạn</span>
              <h2 className="text-2xl md:text-3xl font-bold mt-1">Ưu đãi cuối tuần</h2>
              <p className="text-white/80 text-sm mt-1">Giảm giá theo suất — hết suất là hết ưu đãi. Kết thúc Chủ Nhật 23:59.</p>
            </div>
            {countdown}
          </div>
        )}
        <div className="-mx-4 px-4 flex gap-3 sm:gap-5 overflow-x-auto pb-3 snap-x snap-mandatory">
          {saleProducts.map((p) => (
            <div key={p.slug} className="snap-start shrink-0 w-[46%] sm:w-[260px]">
              <ProductCard product={p} />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
