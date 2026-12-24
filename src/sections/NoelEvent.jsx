import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCatalog } from '../context/CatalogContext'
import { fetchProductsBySlugs } from '../lib/productApi'
import { discountPercent, displayPrice, formatVND } from '../lib/price'
import UiIcon from '../components/UiIcon'
// The shop's own Facebook posters for this event (src/assets/noel/*.jpg
// sources, converted to WebP at build time by scripts/optimize-assets.mjs).
import posterNisC09r2t62 from '../assets/noel/noel-nagakawa-nis-c09r2t62.webp'
import posterNsC09r2u86 from '../assets/noel/noel-nagakawa-ns-c09r2u86.webp'
import posterNsC12r2b86 from '../assets/noel/noel-nagakawa-ns-c12r2b86.webp'
import posterQc09iu36a from '../assets/noel/noel-casper-qc09iu36a.webp'
import posterNisC12r2u51 from '../assets/noel/noel-nagakawa-nis-c12r2u51.webp'

// Noel event section (12/2026), from the QMG Facebook post of 21/12/2026
// ("MUA MÁY LẠNH DỊP NOEL", Siêu sale 24.12), updated 24/12/2026 to the
// shop's Christmas reel terms: event days 24–25/12/2026, 100% genuine,
// free shipping in Bình Dương + TP.HCM, free installation, gifts included,
// hotline 0986 236 836. Each card shows the shop's Facebook poster for
// that model (masked "5.xxxK" price and all — the shop's design) with the
// REAL current catalog price below it (prerender embeds the models on the
// homepage; a background fetch keeps prices fresh). No sale price or
// discount is invented — a strikethrough original price only renders when
// the product data itself carries one. The section hides itself after
// 25/12/2026.
const NOEL_MODELS = [
  { id: 14, slug: 'may-lanh-nagakawa-inverter-1hp-2-5hp-nis-c09r2t62', poster: posterNisC09r2t62 },
  { id: 13, slug: 'may-lanh-nagakawa-1hp-ns-c09r2u86', poster: posterNsC09r2u86 },
  { id: 26, slug: 'may-lanh-nagakawa-1-5hp-ns-c12r2b86-t30', poster: posterNsC12r2b86 },
  { id: 16, slug: 'may-lanh-casper-inverter-1hp-2-5hp-qc09iu36a', poster: posterQc09iu36a },
  { id: 28, slug: 'may-lanh-nagakawa-inverter-1-5hp-nis-c12r2u51-t62', poster: posterNisC12r2u51 },
]

const EVENT_START = Date.parse('2026-12-24T00:00:00+07:00')
const EVENT_END = Date.parse('2026-12-25T23:59:59+07:00')

const BADGES = [
  { icon: 'thumbs-up', label: 'Chất lượng Tốt' },
  { icon: 'shield', label: 'Sản phẩm chính hãng 100%' },
  { icon: 'truck', label: 'Giao hàng 0đ' },
]

// Reel terms (user approved 24/12/2026): no specific gifts or conditions
// are stated in the reel, so none are invented here.
const BENEFITS = [
  { icon: 'truck', label: 'Miễn phí vận chuyển Bình Dương + TP.HCM' },
  { icon: 'wrench', label: 'Miễn phí lắp đặt' },
  { icon: 'package', label: 'Nhiều quà tặng hấp dẫn đi kèm' },
]

function pickNoelProducts(source) {
  const list = Array.isArray(source) ? source : []
  return NOEL_MODELS.map((m) => {
    const found = list.find((p) => Number(p?.id) === m.id || p?.slug === m.slug)
    return found ? { ...found, poster: m.poster } : null
  }).filter(Boolean)
}

// Cheapest priced variant drives the card price (same rule as ProductCard);
// the strikethrough original price comes from that same variant, so a
// discount only shows when the catalog data really has one.
function priceInfo(product) {
  const variants = Array.isArray(product?.variants) ? product.variants : []
  const priced = variants
    .filter((v) => Number(v?.priceNum) > 0)
    .sort((a, b) => Number(a.priceNum) - Number(b.priceNum))
  if (priced.length) {
    const cheapest = priced[0]
    const priceNum = Number(cheapest.priceNum)
    const originalPriceNum = Number(cheapest.originalPriceNum) || 0
    return {
      priceText: `${priced.length > 1 && Number(priced[priced.length - 1].priceNum) > priceNum ? 'Từ ' : ''}${formatVND(priceNum)}`,
      originalPriceNum: originalPriceNum > priceNum ? originalPriceNum : 0,
      discount: discountPercent(priceNum, originalPriceNum),
    }
  }
  const priceNum = Number(product?.priceNum) || 0
  const originalPriceNum = Number(product?.originalPriceNum) || 0
  return {
    priceText: displayPrice(product),
    originalPriceNum: priceNum > 0 && originalPriceNum > priceNum ? originalPriceNum : 0,
    discount: discountPercent(priceNum, originalPriceNum),
  }
}

function pad2(n) {
  return String(n).padStart(2, '0')
}

// Decorative Christmas ornaments (inline SVG, no emoji): hanging baubles
// and snowflakes echoing the Facebook poster, purely visual.
function NoelDecor() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 1200 600"
      preserveAspectRatio="xMidYMin slice"
      fill="none"
    >
      {/* hanging baubles */}
      {[
        { x: 70, len: 90, r: 20, fill: '#f59e0b' },
        { x: 150, len: 55, r: 13, fill: '#ef4444' },
        { x: 1050, len: 70, r: 16, fill: '#f59e0b' },
        { x: 1130, len: 110, r: 22, fill: '#22c55e' },
        { x: 960, len: 45, r: 11, fill: '#ef4444' },
        { x: 240, len: 40, r: 10, fill: '#22c55e' },
      ].map((b, i) => (
        <g key={i} opacity="0.85">
          <line x1={b.x} y1="0" x2={b.x} y2={b.len} stroke="#fde68a" strokeWidth="1.5" opacity="0.7" />
          <rect x={b.x - 5} y={b.len} width="10" height="7" rx="2" fill="#fbbf24" />
          <circle cx={b.x} cy={b.len + 7 + b.r} r={b.r} fill={b.fill} />
          <circle cx={b.x - b.r / 3} cy={b.len + 7 + b.r / 1.6} r={b.r / 3.2} fill="#ffffff" opacity="0.45" />
        </g>
      ))}
      {/* snowflakes */}
      {[
        { x: 330, y: 70, s: 13 },
        { x: 880, y: 120, s: 10 },
        { x: 90, y: 300, s: 10 },
        { x: 1110, y: 330, s: 13 },
        { x: 600, y: 46, s: 9 },
        { x: 450, y: 130, s: 8 },
        { x: 760, y: 60, s: 8 },
      ].map((f, i) => (
        <g key={i} stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.5">
          <line x1={f.x - f.s} y1={f.y} x2={f.x + f.s} y2={f.y} />
          <line x1={f.x} y1={f.y - f.s} x2={f.x} y2={f.y + f.s} />
          <line x1={f.x - f.s * 0.7} y1={f.y - f.s * 0.7} x2={f.x + f.s * 0.7} y2={f.y + f.s * 0.7} />
          <line x1={f.x - f.s * 0.7} y1={f.y + f.s * 0.7} x2={f.x + f.s * 0.7} y2={f.y - f.s * 0.7} />
        </g>
      ))}
      {/* pine sprigs in the top corners */}
      {[
        { x: 0, flip: 1 },
        { x: 1200, flip: -1 },
      ].map((c, i) => (
        <g key={i} stroke="#16a34a" strokeWidth="3" strokeLinecap="round" opacity="0.75">
          {[0, 1, 2, 3, 4].map((n) => (
            <line
              key={n}
              x1={c.x}
              y1={n * 16}
              x2={c.x + c.flip * (120 - n * 18)}
              y2={n * 16 + 34}
            />
          ))}
        </g>
      ))}
    </svg>
  )
}

function NoelCard({ product }) {
  const { priceText, originalPriceNum } = priceInfo(product)
  return (
    <Link
      to={`/san-pham/${product.slug}/`}
      className="group flex flex-col overflow-hidden rounded-xl bg-white shadow-md ring-1 ring-black/5 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
    >
      {/* Square Facebook poster, shown whole — no crop of poster text. */}
      <span className="relative block aspect-square">
        <img
          src={product.poster}
          alt={`${product.name} — poster Siêu sale Noel 24.12`}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </span>
      <span className="flex flex-1 flex-col p-3">
        <span className="mb-1 line-clamp-2 text-[13px] font-semibold leading-snug text-gray-800 transition-colors group-hover:text-primary sm:text-sm">
          {product.name}
        </span>
        <span className="mt-auto">
          <span className="block text-[15px] font-bold text-red-600 sm:text-base">{priceText}</span>
          {originalPriceNum > 0 && (
            <span className="block text-xs text-gray-400 line-through">{formatVND(originalPriceNum)}</span>
          )}
          <span className="mt-2 block rounded-full bg-primary py-1.5 text-center text-xs font-bold text-white transition-colors group-hover:bg-primary-dark">
            Xem chi tiết
          </span>
        </span>
      </span>
    </Link>
  )
}

export default function NoelEvent() {
  const { products } = useCatalog()
  const initial = useMemo(() => pickNoelProducts(products), [products])
  const [noelProducts, setNoelProducts] = useState(initial)

  // Keep prices fresh (and fill the cards on SPA navigation, where the
  // per-page catalog may not include these 5 models).
  useEffect(() => {
    if (initial.length) setNoelProducts(initial)
    const ctrl = new AbortController()
    fetchProductsBySlugs(
      NOEL_MODELS.map((m) => m.slug),
      ctrl.signal,
    )
      .then((bySlug) => {
        const fresh = NOEL_MODELS.map((m) => {
          const found = bySlug.get(m.slug)
          return found ? { ...found, poster: m.poster } : null
        }).filter(Boolean)
        if (fresh.length) setNoelProducts(fresh)
      })
      .catch(() => {})
    return () => ctrl.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Countdown ticks client-side only: the prerendered HTML carries
  // placeholder dashes so it never shows a frozen, wrong countdown.
  // Phase: pending (first paint) -> before (to 24/12 00:00 +07) ->
  // live (to 25/12 23:59:59 +07) -> ended (section hides itself).
  const [tick, setTick] = useState({ phase: 'pending', remainMs: 0 })
  useEffect(() => {
    const update = () => {
      const now = Date.now()
      if (now < EVENT_START) setTick({ phase: 'before', remainMs: EVENT_START - now })
      else if (now <= EVENT_END) setTick({ phase: 'live', remainMs: EVENT_END - now })
      else setTick({ phase: 'ended', remainMs: 0 })
    }
    update()
    const timer = setInterval(update, 1000)
    return () => clearInterval(timer)
  }, [])

  if (tick.phase === 'ended') return null

  const totalSeconds = Math.max(0, Math.floor(tick.remainMs / 1000))
  const units = [
    { value: tick.phase === 'pending' ? '--' : pad2(Math.floor(totalSeconds / 86400)), label: 'Ngày' },
    { value: tick.phase === 'pending' ? '--' : pad2(Math.floor((totalSeconds % 86400) / 3600)), label: 'Giờ' },
    { value: tick.phase === 'pending' ? '--' : pad2(Math.floor((totalSeconds % 3600) / 60)), label: 'Phút' },
    { value: tick.phase === 'pending' ? '--' : pad2(totalSeconds % 60), label: 'Giây' },
  ]

  return (
    <section
      id="noel-event"
      className="relative overflow-hidden bg-gradient-to-br from-[#7f1d1d] via-[#991b1b] to-[#14532d] py-10 sm:py-12"
    >
      <NoelDecor />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center gap-6 text-center lg:flex-row lg:items-end lg:justify-between lg:text-left">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 text-xs font-extrabold uppercase tracking-widest text-red-900 shadow">
              <UiIcon name="snowflake" className="h-3.5 w-3.5" />
              Siêu sale 24.12
            </span>
            <h2 className="mt-3 text-3xl font-extrabold uppercase leading-tight text-white sm:text-4xl">
              Mua máy lạnh dịp Noel
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-red-50 sm:text-base">
              Chương trình ưu đãi đặc biệt từ Quang Minh Group trong hai ngày{' '}
              <strong className="text-amber-300">24–25/12/2026</strong> — máy lạnh chính hãng
              100%, <strong className="text-amber-300">FREESHIP 0Đ khu vực Bình Dương và TP.HCM</strong>.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2 lg:justify-start">
              {BADGES.map((b) => (
                <span
                  key={b.label}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-white ring-1 ring-white/30 backdrop-blur-sm"
                >
                  <UiIcon name={b.icon} className="h-4 w-4 text-amber-300" />
                  {b.label}
                </span>
              ))}
            </div>
          </div>

          <div className="shrink-0">
            <p className="mb-2 flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-widest text-amber-200 lg:justify-end">
              <UiIcon name="clock" className="h-4 w-4" />
              {tick.phase === 'live' ? 'Đang diễn ra — kết thúc sau' : 'Bắt đầu sau'}
            </p>
            <div className="flex justify-center gap-2 lg:justify-end" aria-label="Đếm ngược sự kiện Noel 24-25/12/2026">
              {units.map((u) => (
                <span
                  key={u.label}
                  className="w-16 rounded-xl bg-black/35 px-2 py-2.5 text-center ring-1 ring-white/20 backdrop-blur-sm sm:w-[72px]"
                >
                  <span className="block text-2xl font-extrabold tabular-nums text-white sm:text-3xl">
                    {u.value}
                  </span>
                  <span className="mt-0.5 block text-[11px] font-semibold uppercase tracking-wide text-amber-200">
                    {u.label}
                  </span>
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {noelProducts.map((p) => (
            <NoelCard key={p.id || p.slug} product={p} />
          ))}
          {noelProducts.length === 0 &&
            NOEL_MODELS.map((m) => (
              <div key={m.id} className="aspect-[2/3] animate-pulse rounded-xl bg-white/15" aria-hidden="true" />
            ))}
        </div>

        <div className="mt-7 flex flex-col items-center gap-4 text-center">
          <ul className="flex flex-wrap justify-center gap-2" aria-label="Quyền lợi chương trình Noel">
            {BENEFITS.map((b) => (
              <li
                key={b.label}
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3.5 py-2 text-xs font-bold text-amber-100 ring-1 ring-amber-300/40 backdrop-blur-sm sm:text-sm"
              >
                <UiIcon name={b.icon} className="h-4 w-4 shrink-0 text-amber-300" />
                {b.label}
              </li>
            ))}
          </ul>
          <a
            href="tel:0986236836"
            className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-5 py-2.5 text-sm font-extrabold text-red-900 shadow-lg transition-colors hover:bg-amber-300"
          >
            <UiIcon name="phone" className="h-4 w-4" />
            Hotline: 0986 236 836
          </a>
        </div>
      </div>
    </section>
  )
}
