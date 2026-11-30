import { useEffect, useState } from 'react'
import ProductCard from '../components/ProductCard'
import { useCatalog } from '../context/CatalogContext'
import { saleInfo } from '../lib/search'

// The sale ends Sunday 23:59 local time and rolls to the next week
// automatically, so the countdown is always live without admin config.
function endOfWeek() {
  const now = new Date()
  const end = new Date(now)
  end.setDate(now.getDate() + ((7 - now.getDay()) % 7))
  end.setHours(23, 59, 59, 999)
  return end
}

function remainingParts(target) {
  const diff = Math.max(0, target.getTime() - Date.now())
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor(diff / 3600000) % 24,
    mins: Math.floor(diff / 60000) % 60,
    secs: Math.floor(diff / 1000) % 60,
  }
}

const pad = (n) => String(n).padStart(2, '0')

export default function SaleCountdown() {
  const { products, loading } = useCatalog()
  const [target, setTarget] = useState(endOfWeek)
  const [left, setLeft] = useState(() => remainingParts(endOfWeek()))
  // Countdown digits depend on the clock, so they render only after mount
  // (otherwise the server value and the client value differ on hydration).
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    const t = setInterval(() => {
      const next = endOfWeek()
      if (next.getTime() !== target.getTime()) setTarget(next)
      setLeft(remainingParts(next))
    }, 1000)
    return () => clearInterval(t)
  }, [target])

  const saleProducts = products
    .filter((p) => saleInfo(p).discount > 0)
    .sort((a, b) => saleInfo(b).discount - saleInfo(a).discount)

  if (loading || saleProducts.length === 0) return null

  const units = [
    { value: left.days, label: 'Ngày' },
    { value: left.hours, label: 'Giờ' },
    { value: left.mins, label: 'Phút' },
    { value: left.secs, label: 'Giây' },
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
                  {mounted ? pad(u.value) : '--'}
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
