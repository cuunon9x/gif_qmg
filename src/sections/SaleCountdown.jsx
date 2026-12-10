import { useEffect, useState } from 'react'
import ProductCard from '../components/ProductCard'
import { useCatalog } from '../context/CatalogContext'
import { saleInfo } from '../lib/search'
import { saleBannerTheme } from '../lib/saleBannerThemes'
import { fetchProductPage } from '../lib/productApi'
import { cloudinaryOptimized } from '../lib/cloudinary'

export default function SaleCountdown() {
  const { products, loading, saleBanner } = useCatalog()

  // Lazy catalog (12/2026): first paint uses the prerendered on-sale
  // products; a background fetch keeps the sale list fresh without
  // downloading the whole catalog. The sale is currently on hold
  // (0 products on sale), so this renders nothing until a sale runs.
  const [saleProducts, setSaleProducts] = useState(() =>
    (products || [])
      .filter((p) => saleInfo(p).discount > 0)
      .sort((a, b) => saleInfo(b).discount - saleInfo(a).discount),
  )
  useEffect(() => {
    const ctrl = new AbortController()
    fetchProductPage({ sort: 'discount', limit: 50 }, ctrl.signal)
      .then((data) =>
        setSaleProducts(
          data.products
            .filter((p) => saleInfo(p).discount > 0)
            .sort((a, b) => saleInfo(b).discount - saleInfo(a).discount),
        ),
      )
      .catch(() => {})
    return () => ctrl.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (loading || saleProducts.length === 0) return null

  // Campaign set by the admin in /admin/sale-banner (image + title +
  // subtitle + CTA). When none is active, the frame falls back to content
  // computed from the live sale data, so it never shows a stale campaign.
  const campaign = saleBanner && typeof saleBanner === 'object' && saleBanner.active ? saleBanner : null

  // Featured product: the biggest discount. Its slots are the real urgency
  // (claimed/total) — the old weekly countdown reset every Sunday whether
  // the sale ended or not, so it is gone.
  const top = saleProducts[0]
  const topSale = saleInfo(top)
  const total = topSale.saleTotal || 0
  const claimed = topSale.saleClaimed || 0
  const remaining = total > 0 ? Math.max(total - claimed, 0) : 0

  const title = campaign?.title || 'Ưu đãi cuối tuần'
  const subtitle = campaign?.subtitle || 'Giảm giá theo suất — hết suất là hết ưu đãi.'
  const ctaText = campaign?.ctaText || 'Xem sản phẩm đang giảm giá'
  const ctaLink = campaign?.ctaLink || '/may-lanh'
  // Campaign photo first; otherwise the featured product's own photo
  // (same images[0] || image fallback as ProductCard).
  const image =
    campaign?.image ||
    (Array.isArray(top.images) && top.images.length ? top.images[0] : null) ||
    top.image ||
    ''

  // Background theme: admin picks it in /admin/sale-banner; unknown or
  // missing theme falls back to red (the original look).
  const theme = saleBannerTheme(campaign?.theme)

  return (
    <section className="py-12 bg-white">
      <div className="max-w-7xl mx-auto px-4">
        {/* Split banner: offer on the left, photo on the right. The theme
            color lives INSIDE the frame — left panel plus the color around
            the photo; the section outside the frame stays white. */}
        <div className="relative rounded-2xl overflow-hidden mb-6 shadow-lg grid lg:grid-cols-[55%_45%] text-white">
          <div className={`relative ${theme.panel} p-6 sm:p-8 lg:p-10 flex flex-col justify-center`}>
            <span className="font-semibold text-xs uppercase tracking-widest text-amber-200">Khuyến mãi có hạn</span>
            <h2 className="text-2xl md:text-4xl font-bold mt-2">{title}</h2>
            <p className="mt-2 text-4xl md:text-5xl font-extrabold text-amber-300">
              Giảm đến {topSale.discount}%
            </p>
            {subtitle && <p className="text-white/85 text-sm md:text-base mt-3">{subtitle}</p>}
            {total > 0 && (
              <div className="mt-5 max-w-sm">
                <div className="flex justify-between text-xs font-semibold text-white/90 mb-1.5">
                  <span>Đã lấy {claimed}/{total} suất</span>
                  <span>Còn {remaining} suất</span>
                </div>
                <div className="h-2.5 rounded-full bg-black/30 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-400"
                    style={{ width: `${Math.min((claimed / total) * 100, 100)}%` }}
                  />
                </div>
              </div>
            )}
            <div className="mt-6">
              <a
                href={ctaLink}
                className="cta-pulse inline-block bg-amber-400 text-red-900 font-bold px-6 py-2.5 rounded-full text-sm hover:bg-amber-300 transition-colors"
              >
                {ctaText}
              </a>
            </div>
          </div>
          <div className={`relative ${theme.panel} p-4 sm:p-5 flex`}>
            <div className="relative flex-1 min-h-[200px] sm:min-h-[260px] rounded-xl overflow-hidden">
              {image && (
                <img src={cloudinaryOptimized(image, 1200)} alt={title} className="absolute inset-0 w-full h-full object-cover" loading="lazy" />
              )}
            </div>
          </div>
        </div>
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
