import ProductCard from '../components/ProductCard'
import { useCatalog } from '../context/CatalogContext'
import { saleInfo } from '../lib/search'
import { useWeekCountdown, pad2 } from '../hooks/useWeekCountdown'

export default function SaleCountdown() {
  const { products, loading } = useCatalog()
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

  return (
    <section className="py-12 bg-gradient-to-br from-red-600 via-red-500 to-amber-500 text-white">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <span className="font-semibold text-xs uppercase tracking-widest text-amber-200">Khuyến mãi có hạn</span>
            <h2 className="text-2xl md:text-3xl font-bold mt-1">Ưu đãi cuối tuần</h2>
            <p className="text-white/80 text-sm mt-1">Giảm giá theo suất — hết suất là hết ưu đãi. Kết thúc Chủ Nhật 23:59.</p>
          </div>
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
        </div>
        <div className="-mx-4 px-4 flex gap-5 overflow-x-auto pb-3 snap-x snap-mandatory">
          {saleProducts.map((p) => (
            <div key={p.slug} className="snap-start shrink-0 w-[78%] sm:w-[320px]">
              <ProductCard product={p} />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
