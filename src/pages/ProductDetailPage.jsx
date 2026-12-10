import { useEffect, useRef, useState } from 'react'
import UiIcon from '../components/UiIcon'

import { useParams, Link, useNavigate } from 'react-router-dom'

import { useCart } from '../context/CartContext'

import { useCompare } from '../context/CompareContext'

import ProductCard from '../components/ProductCard'

import FlashSaleStrip from '../components/FlashSaleStrip'

import StickyBuyBar from '../components/StickyBuyBar'

import FacebookReels from '../sections/FacebookReels'

import { QmgCommitment, PdpQA, PdpAskForm, PdpSurvey, PriceAlert } from '../components/PdpExtras'

import useInView from '../hooks/useInView'

import { useCatalog } from '../context/CatalogContext'
import { fetchProductBySlug, fetchProductPage } from '../lib/productApi'
import { cloudinaryOptimized } from '../lib/cloudinary'
import { subOfProduct } from '../lib/subcategory'

import { parseDescription } from '../lib/description'

import { displayPrice, formatVND, discountPercent, formatSoldCount } from '../lib/price'



const DESCRIPTION_VISIBLE_ITEMS = 5



function ProductDescription({ description, variantLabel }) {

  const [expanded, setExpanded] = useState(false)

  const parsed = parseDescription(description)

  if (!parsed) return null

  const hiddenCount = parsed.mode === 'list' ? parsed.items.length - DESCRIPTION_VISIBLE_ITEMS : 0

  const collapsible = hiddenCount > 0

  return (

    <div className="mb-6">

      {variantLabel && (

        <p className="text-xs font-semibold text-primary mb-2">Thông số kỹ thuật của loại {variantLabel}</p>

      )}

      {parsed.mode === 'list' ? (

        <>

          {parsed.heading && (

            <h3 className="font-bold text-gray-800 text-sm mb-2">{parsed.heading}</h3>

          )}

          <ul className="list-disc pl-5 space-y-1.5 text-sm text-gray-600">

            {parsed.items.map((item, i) => (

              <li key={i} className={collapsible && !expanded && i >= DESCRIPTION_VISIBLE_ITEMS ? 'hidden' : ''}>

                {item}

              </li>

            ))}

          </ul>

          {collapsible && (

            <button

              type="button"

              onClick={() => setExpanded((v) => !v)}

              className="mt-3 w-full bg-primary text-white font-bold py-3 rounded-full text-sm shadow hover:bg-primary-dark transition-colors"

            >

              {expanded ? 'Thu gọn \u25b2' : `Xem thêm ${hiddenCount} thông số \u25bc`}

            </button>

          )}

        </>

      ) : parsed.mode === 'paragraphs' ? (

        <div className="space-y-2">

          {parsed.paragraphs.map((p, i) => (

            <p key={i} className="text-gray-600 text-sm leading-relaxed">{p}</p>

          ))}

        </div>

      ) : (

        <p className="text-gray-600 text-sm leading-relaxed">{parsed.text}</p>

      )}

    </div>

  )

}



export default function ProductDetailPage({ onCartOpen }) {

  const { slug } = useParams()

  const { products, categories, subcategories, loading } = useCatalog()

  // Single-product API (12/2026) + lazy catalog: the prerendered product
  // (from the per-page initialData) renders instantly on first paint; a
  // background single-product fetch then refreshes the live price/name,
  // so a change saved in admin shows up on the next page load. The same
  // fetch also covers a new product with no prerendered page yet.
  const [fetchedProduct, setFetchedProduct] = useState(null)
  const [fetchingSingle, setFetchingSingle] = useState(false)
  const catalogProduct = products.find(p => p.slug === slug) || null
  const product = fetchedProduct || catalogProduct

  useEffect(() => {
    // New slug: drop any previously fetched product.
    setFetchedProduct(null)
    setFetchingSingle(false)
  }, [slug])

  useEffect(() => {
    if (!slug) return undefined
    const ctrl = new AbortController()
    let cancelled = false
    setFetchingSingle(true)
    fetchProductBySlug(slug, ctrl.signal)
      .then((p) => { if (!cancelled && p) setFetchedProduct(p) })
      .catch(() => {})
      .finally(() => { if (!cancelled) setFetchingSingle(false) })
    return () => { cancelled = true; ctrl.abort() }
  }, [slug])

  // Breadcrumb: Trang chủ / <danh mục cha> / <hãng> / <tên sản phẩm> (12/2026)

  // product.category is the subcategory int id (or the old slug) -
  // subOfProduct matches either form.
  const brand = subOfProduct(subcategories, product)

  const parentCat = brand ? categories.find(c => c.slug === brand.parentSlug) : null

  const [activeImg, setActiveImg] = useState(0)

  const [activeVid, setActiveVid] = useState(0)

  const [mediaTab, setMediaTab] = useState('images')

  const [qty, setQty] = useState(1)

  const [variantId, setVariantId] = useState(() => {

    const vs = Array.isArray(product?.variants) ? product.variants : []

    return vs[0]?.id || ''

  })

  const [addedMsg, setAddedMsg] = useState(false)

  const [lightboxIndex, setLightboxIndex] = useState(null)

  // Policy "Xem thêm" (12/2026): each policy block shows only its first

  // item; the toggle reveals the rest (all screen sizes).

  const [warrantyOpen, setWarrantyOpen] = useState(false)

  const [shipOpen, setShipOpen] = useState(false)

  const [installOpen, setInstallOpen] = useState(false)

  const lightboxTouchX = useRef(null)



  function lightboxGo(delta) {

    const imgs = Array.isArray(product?.images)

      ? product.images.filter(Boolean)

      : (product?.image ? [product.image] : [])

    if (!imgs.length || lightboxIndex === null) return

    const next = (lightboxIndex + delta + imgs.length) % imgs.length

    setLightboxIndex(next)

    setActiveImg(next)

  }



  useEffect(() => {

    if (lightboxIndex === null) return

    const onKey = (e) => {

      if (e.key === 'Escape') setLightboxIndex(null)

      else if (e.key === 'ArrowLeft') lightboxGo(-1)

      else if (e.key === 'ArrowRight') lightboxGo(1)

    }

    window.addEventListener('keydown', onKey)

    document.body.style.overflow = 'hidden'

    return () => {

      window.removeEventListener('keydown', onKey)

      document.body.style.overflow = ''

    }

  }, [lightboxIndex])

  const [relRef, relIn] = useInView()

  const { add, buildCartKey } = useCart()

  const { toggle, has } = useCompare()

  const inCompare = has(product?.slug)

  const navigate = useNavigate()



  useEffect(() => { window.scrollTo(0, 0) }, [slug])

  useEffect(() => {

    const imgs = Array.isArray(product?.images)

      ? product.images.filter(Boolean)

      : (product?.image ? [product.image] : [])

    const vids = Array.isArray(product?.videos) ? product.videos.filter(Boolean) : []

    const variants = Array.isArray(product?.variants) ? product.variants : []

    const firstVariantId = variants[0]?.id || ''



    setActiveImg(0)

    setActiveVid(0)

    setMediaTab(imgs.length ? 'images' : (vids.length ? 'video' : 'images'))

    setQty(1)

    setVariantId(firstVariantId)

  }, [slug, product?.image, product?.images, product?.videos])


  // Related products: first paint uses the prerendered same-brand products
  // (embedded per-page); a background fetch refreshes them from the live
  // API (same category) instead of reading the whole catalog.
  // NOTE: these hooks must stay above the early returns below —
  // on client-side navigation the product is null on first render
  // (not in the per-page catalog yet), so a hook here would be
  // skipped on that render and React would throw
  // "Rendered more hooks than during the previous render".
  const [related, setRelated] = useState(() =>
    product
      ? (products || [])
          .filter(p => p.category === product.category && p.slug !== product.slug)
          .slice(0, 4)
      : [],
  )
  useEffect(() => {
    if (!product?.category) return undefined
    const ctrl = new AbortController()
    fetchProductPage({ category: product.category, limit: 5 }, ctrl.signal)
      .then((data) =>
        setRelated(
          data.products.filter(p => p.slug !== product.slug).slice(0, 4),
        ),
      )
      .catch(() => {})
    return () => ctrl.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.category, product?.slug])


  function buildProductForCart() {

    const variants = Array.isArray(product?.variants) ? product.variants : []

    const selected = variants.find((v) => v?.id === variantId) || null

    const safeVariantId = selected?.id || ''

    const safeVariantLabel = selected?.label || ''

    const variantPriceNum = Number(selected?.priceNum) || 0

    const variantPrice = typeof selected?.price === 'string' ? selected.price : null



    const productForCart = {

      ...product,

      variantId: safeVariantId,

      variantLabel: safeVariantLabel,

      cartKey: buildCartKey({ slug: product?.slug, variantId: safeVariantId }),

      priceNum: variantPriceNum > 0 ? variantPriceNum : product?.priceNum,

      price: variantPriceNum > 0 ? (variantPrice || product?.price) : product?.price,

    }



    // TẠM TẮT TỒN KHO (12/2026): sản phẩm lên web luôn có hàng, không giới

    // hạn số lượng theo tồn kho nữa.

    const safeQty = Math.max(1, Math.floor(Number(qty) || 1))

    return { productForCart, safeQty }

  }



  function handleAddToCart() {

    const built = buildProductForCart()

    if (!built) return

    add(built.productForCart, built.safeQty)

    setAddedMsg(true)

    setTimeout(() => setAddedMsg(false), 2000)

    if (onCartOpen) onCartOpen()

  }



  function handleBuyNow() {

    const built = buildProductForCart()

    if (!built) return

    add(built.productForCart, built.safeQty)

    navigate('/checkout')

  }



  // Still loading the catalog, or fetching this one product: show the
  // loading state, not "not found" (the product may just not have
  // arrived yet).
  if (!product && (loading || fetchingSingle)) {

    return (

      <main className="pt-24 min-h-screen flex flex-col items-center justify-center text-center px-4">

        <div className="text-5xl mb-4">⏳</div>

        <h2 className="text-xl font-bold text-gray-700 mb-2">Đang tải sản phẩm...</h2>

      </main>

    )

  }



  if (!product) {

    return (

      <main className="pt-24 min-h-screen flex flex-col items-center justify-center text-center px-4">

        <div className="text-5xl mb-4">😕</div>

        <h2 className="text-xl font-bold text-gray-700 mb-2">Không tìm thấy sản phẩm</h2>

        <Link to="/" className="text-primary hover:underline text-sm">← Về trang chủ</Link>

      </main>

    )

  }



  const images = Array.isArray(product.images)

    ? product.images.filter(Boolean)

    : (product.image ? [product.image] : [])

  const videos = Array.isArray(product.videos) ? product.videos.filter(Boolean) : []

  const variants = Array.isArray(product.variants) ? product.variants : []

  const selectedVariant = variants.find((v) => v?.id === variantId) || null

  const shownPrice = selectedVariant?.priceNum > 0

    ? displayPrice({ ...product, priceNum: selectedVariant.priceNum, price: selectedVariant.price || product.price })

    : displayPrice(product)



  const effectiveDetailPriceNum = selectedVariant?.priceNum > 0 ? selectedVariant.priceNum : (Number(product?.priceNum) || 0)

  const variantOriginalPriceNum = Number(selectedVariant?.originalPriceNum) || 0

  const effectiveDetailOriginalPriceNum = variantOriginalPriceNum > 0 ? variantOriginalPriceNum : (Number(product?.originalPriceNum) || 0)

  const detailDiscount = discountPercent(effectiveDetailPriceNum, effectiveDetailOriginalPriceNum)

  const detailSoldText = formatSoldCount(product?.soldCount)

  const detailRatingNum = Number(product?.rating) || 0

  const variantSaleTotal = Number(selectedVariant?.saleTotal) || 0

  const detailSaleTotal = variantSaleTotal > 0 ? variantSaleTotal : (Number(product?.saleTotal) || 0)

  const detailSaleClaimed = Math.min(variantSaleTotal > 0 ? (Number(selectedVariant?.saleClaimed) || 0) : (Number(product?.saleClaimed) || 0), detailSaleTotal)



  return (

    <main className="pt-20 pb-24 min-h-screen">



      {/* Main detail */}

      <section className="max-w-7xl mx-auto px-4 py-10">

        <nav className="text-xs text-gray-400 mb-6" aria-label="Breadcrumb">

          <Link to="/" className="hover:text-primary">Trang chủ</Link>

          {parentCat && (

            <>

              {' / '}

              <Link to={`/${parentCat.slug}`} className="hover:text-primary">{parentCat.label}</Link>

            </>

          )}

          {brand && (

            <>

              {' / '}

              <Link to={`/${brand.slug}`} className="hover:text-primary">{brand.label}</Link>

            </>

          )}

          {' / '}

          <span className="text-gray-600">{product.name}</span>

        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10">

          {/* Gallery */}

          <div className="contents lg:block">

            <div className="order-1">

            {(videos.length > 0 || images.length > 0) && (

              <div className="flex gap-2 mb-3 flex-wrap">

                {images.length > 0 && (

                  <button

                    type="button"

                    onClick={() => setMediaTab('images')}

                    className={`px-4 py-2 rounded-full text-xs font-bold border transition-colors ${

                      mediaTab === 'images'

                        ? 'bg-primary text-white border-primary'

                        : 'bg-white text-gray-700 border-gray-200 hover:border-primary'

                    }`}

                  >

                    Hình ảnh

                  </button>

                )}

                {videos.length > 0 && (

                  <button

                    type="button"

                    onClick={() => setMediaTab('video')}

                    className={`px-4 py-2 rounded-full text-xs font-bold border transition-colors ${

                      mediaTab === 'video'

                        ? 'bg-primary text-white border-primary'

                        : 'bg-white text-gray-700 border-gray-200 hover:border-primary'

                    }`}

                  >

                    Video

                  </button>

                )}

              </div>

            )}



            <div className="relative rounded-2xl overflow-hidden aspect-square bg-gray-50 mb-3">

              {mediaTab === 'video' && videos[activeVid] ? (

                <video

                  key={`video-${activeVid}`}

                  src={videos[activeVid]}

                  controls

                  className="w-full h-full object-cover"

                />

              ) : (

                <img

                  src={cloudinaryOptimized(images[activeImg], 1200)}

                  alt={product.name}

                  onClick={() => setLightboxIndex(activeImg)}

                  className="w-full h-full object-cover cursor-zoom-in"

                />

              )}

              {mediaTab === 'images' && images.length > 0 && (

                <button

                  type="button"

                  aria-label="Xem toàn màn hình"

                  onClick={() => setLightboxIndex(activeImg)}

                  className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/50 text-white text-base flex items-center justify-center hover:bg-black/70 transition-colors"

                >

                  ⛶

                </button>

              )}

            </div>



            {mediaTab === 'images' && images.length > 1 && (

              <div className="flex gap-2 overflow-x-auto pb-1">

                {images.map((img, i) => (

                  <button

                    key={i}

                    onClick={() => setActiveImg(i)}

                    className={`shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-colors ${

                      i === activeImg ? 'border-primary' : 'border-transparent'

                    }`}

                  >

                    <img src={cloudinaryOptimized(img, 200)} alt="" className="w-full h-full object-cover" loading="lazy" />

                  </button>

                ))}

              </div>

            )}



            {mediaTab === 'video' && videos.length > 1 && (

              <div className="flex gap-2 overflow-x-auto pb-1">

                {videos.map((_, i) => (

                  <button

                    key={i}

                    onClick={() => setActiveVid(i)}

                    className={`shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-colors bg-gray-50 ${

                      i === activeVid ? 'border-primary' : 'border-transparent'

                    }`}

                    aria-label={`Chọn video ${i + 1}`}

                  >

                    <div className="w-full h-full flex items-center justify-center text-primary font-bold">

                      ▶

                    </div>

                  </button>

                ))}

              </div>

            )}



            {/* B1 — "QMG cam kết" compact box, right under the gallery (12/2026) */}

            <QmgCommitment />

            </div>



            {/* Chính sách bảo trì — thay mục "QMG HVAC cam kết" (12/2026, nội dung từ poster chính sách) */}

            <div className="lg:mt-5 rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 order-4">

              <h3 className="font-bold text-gray-800 text-sm mb-3"><UiIcon name="shield" className="mr-1.5 h-4 w-4" />Chính sách bảo trì</h3>

              <ol className="space-y-2.5 text-xs sm:text-sm text-gray-600 leading-relaxed">

                <li className="flex items-start gap-2"><span className="w-5 h-5 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">1</span>Toàn bộ sản phẩm Máy lạnh do Điện Lạnh Quang Minh bán ra 100% là hàng chính hãng, bảo hành toàn quốc, khi có lỗi sản phẩm hãng sẽ xuống kiểm tra bảo hành trực tiếp tại nhà (trừ gia dụng nhỏ).</li>

                <li className={warrantyOpen ? 'flex items-start gap-2' : 'hidden'}><span className="w-5 h-5 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">2</span>Mỗi sản phẩm có thời gian bảo hành và chính sách bảo hành khác nhau theo quy định của hãng đưa ra. Để biết được chi tiết thời gian và chính sách bảo hành của sản phẩm, khách hàng có thể xem bên dưới phần mô tả hoặc nhắn tin qua chatbot để được hỗ trợ nhanh nhất.</li>

                <li className={warrantyOpen ? 'flex items-start gap-2' : 'hidden'}><span className="w-5 h-5 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">3</span>Để đảm bảo được hỗ trợ bảo hành/trả hàng/hoàn tiền nhanh chóng, khách hàng vui lòng quay video đầy đủ ngay khi nhận/khui hàng, kiểm tra kỹ bên ngoài và bên trong của sản phẩm. Giữ lại thùng (thùng giấy, xốp bảo vệ, túi ni lông...) và phụ kiện để được xử lý đổi trả khi sản phẩm bị lỗi.</li>

                <li className={warrantyOpen ? 'flex items-start gap-2' : 'hidden'}><span className="w-5 h-5 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">4</span>Với các sản phẩm đã được cắm điện sử dụng và/hoặc lắp đặt và gặp lỗi kĩ thuật: sản phẩm sẽ được hưởng chế độ bảo hành theo đúng chính sách của nhà sản xuất.</li>

                <li className={warrantyOpen ? 'flex items-start gap-2' : 'hidden'}><span className="w-5 h-5 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">5</span>Để đăng ký kích hoạt bảo hành &amp; kiểm tra thông tin bảo hành, khách hàng vui lòng liên hệ qua chatbot.</li>

              </ol>

              <button type="button" onClick={() => setWarrantyOpen((v) => !v)} className="mt-3 text-sm text-primary font-semibold hover:underline">

                {warrantyOpen ? 'Thu gọn ▲' : 'Xem thêm ▼'}

              </button>

              <div className="mt-3 pt-3 border-t border-gray-100 flex flex-wrap gap-3 text-xs">

                <Link to="/chinh-sach-mua-hang" className="text-primary hover:underline font-medium">

                  <UiIcon name="clipboard" className="mr-1 h-3.5 w-3.5" />Chính sách mua hàng

                </Link>

                <span className="text-gray-300">|</span>

                <Link to="/chinh-sach-bao-mat" className="text-gray-500 hover:text-primary hover:underline">

                  Chính sách bảo mật

                </Link>

              </div>

            </div>

            {/* Chính sách lắp đặt — cùng cột với chính sách bảo trì (12/2026) */}

            <div className="lg:mt-5 rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 order-5">

              <h3 className="font-bold text-gray-800 text-sm mb-3"><UiIcon name="wrench" className="mr-1.5 h-4 w-4" />Chính sách lắp đặt</h3>

              <ol className="space-y-2.5 text-xs sm:text-sm text-gray-600 leading-relaxed">

                <li className="flex items-start gap-2"><span className="w-5 h-5 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">1</span><span>Hiện tại những đơn hàng nhà bán tự vận chuyển, Điện Lạnh Quang Minh chỉ đang hỗ trợ lắp đặt tại khu vực Hồ Chí Minh (Bình Dương).<br />Đối với sản phẩm Máy lạnh: Miễn phí lắp đặt cơ bản (nếu khách hàng đã có sẵn đường nước thoát), có tính phí nếu có phát sinh đi đường nước.</span></li>

                <li className={installOpen ? 'flex items-start gap-2' : 'hidden'}><span className="w-5 h-5 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">2</span>Khách hàng có nhu cầu lắp đặt có tính phí, vui lòng liên hệ chatbot để được báo giá và thời gian lắp đặt chi tiết.</li>

                <li className={installOpen ? 'flex items-start gap-2' : 'hidden'}><span className="w-5 h-5 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">3</span>Khách hàng có thể lựa chọn đơn vị lắp đặt khác và vẫn được hưởng đầy đủ chế độ bảo hành của sản phẩm. Tuy nhiên, nếu trong quá trình sử dụng phát sinh lỗi và hãng xác định nguyên nhân do quá trình lắp đặt, khách hàng sẽ phải liên hệ đơn vị lắp đặt đó để được bảo hành.</li>

              </ol>

              <button type="button" onClick={() => setInstallOpen((v) => !v)} className="mt-3 text-sm text-primary font-semibold hover:underline">

                {installOpen ? 'Thu gọn ▲' : 'Xem thêm ▼'}

              </button>

            </div>

          </div>



          {/* Info */}

          <div className="contents lg:block">

            <div className="order-2">

            {product.badge && (

              <span className="inline-block bg-primary text-white text-xs font-bold px-3 py-1 rounded-full mb-3">

                {product.badge}

              </span>

            )}

            <h1 className="text-2xl md:text-3xl font-extrabold text-gray-800 mb-2">{product.name}</h1>

            <div className="text-2xl font-bold text-primary mb-4">{shownPrice}</div>

        {detailDiscount > 0 && (

          <div className="flex items-center gap-2 mb-4 -mt-2">

            <span className="text-gray-400 line-through text-lg">{formatVND(effectiveDetailOriginalPriceNum)}</span>

            <span className="bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-full">-{detailDiscount}%</span>

          </div>

        )}

        {(detailRatingNum > 0 || detailSoldText) && (

          <p className="text-sm text-gray-500 mb-4">

            {detailRatingNum > 0 && <span className="text-amber-500 font-semibold">★ {detailRatingNum.toFixed(1)}</span>}

            {detailRatingNum > 0 && detailSoldText && ' • '}

            {detailSoldText && <span>Đã bán {detailSoldText}</span>}

          </p>

        )}

        {/* B4 — "Báo khi giảm giá" under the price area (12/2026) */}

        <PriceAlert product={product} />

            {/* Quick info chips */}

            <div className="flex flex-wrap gap-2 mb-4">

              {product.subcatLabel && (

                <span className="bg-primary-light text-primary text-xs font-semibold px-3 py-1.5 rounded-full">

                  {product.subcatLabel}

                </span>

              )}

              {typeof product.tags === 'string' && product.tags.split(',').map((t) => t.trim()).filter(Boolean).map((tag) => (

                <span key={tag} className="bg-gray-100 text-gray-600 text-xs px-3 py-1.5 rounded-full capitalize">

                  {tag}

                </span>

              ))}

            </div>

        {detailSaleTotal > 0 && (

          <div className="mb-4 max-w-xs">

            <div className="relative h-6 rounded-full bg-amber-100 overflow-hidden">

              <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-amber-300 to-amber-500" style={{ width: `${Math.round((detailSaleClaimed / detailSaleTotal) * 100)}%` }} />

              <span className="relative flex items-center justify-center h-full text-xs font-bold text-amber-800"><UiIcon name="flame" className="mr-0.5 h-3.5 w-3.5" />{detailSaleClaimed}/{detailSaleTotal} Suất</span>

            </div>

          </div>

        )}

        {detailDiscount > 0 && (

          <FlashSaleStrip

            remaining={detailSaleTotal > 0 ? Math.max(0, detailSaleTotal - detailSaleClaimed) : 0}

            total={detailSaleTotal}

          />

        )}

            <ProductDescription

              key={selectedVariant?.id || "all"}

              description={(selectedVariant?.specs || "").trim() || product.description}

              variantLabel={(selectedVariant?.specs || "").trim() ? selectedVariant.label : null}

            />



            {/* Feature list */}

            {Array.isArray(product.contents) && product.contents.length > 0 && (

              <div className="bg-primary-light rounded-xl p-5 lg:mb-6">

                <h3 className="font-bold text-gray-700 text-sm mb-3"><UiIcon name="clipboard" className="mr-1.5 h-4 w-4" />Tính năng nổi bật</h3>

                <ul className="space-y-1.5">

                  {product.contents.map((item, i) => (

                    <li key={i} className="flex items-start gap-2 text-sm text-gray-600">

                      <span className="text-primary mt-0.5">✓</span>{item}

                    </li>

                  ))}

                </ul>

              </div>

            )}

            </div>





            {/* Khung mua hàng — gom chọn loại, số lượng, ship, nút mua thành một khối */}

            <div className="contents lg:block rounded-2xl border border-gray-200 bg-white p-4 lg:space-y-4">

            <div className="order-2 space-y-4">

            {/* Variants */}

            {variants.length > 0 && (

              <div>

                <label className="text-sm font-medium text-gray-700 block mb-2">Chọn loại:</label>

                <div className="flex flex-wrap gap-2">

                  {variants.map((v) => (

                    <button

                      key={v.id}

                      type="button"

                      onClick={() => setVariantId(v.id)}

                      className={`px-4 py-2 rounded-full text-xs font-bold border transition-colors ${

                        v.id === variantId

                          ? 'bg-primary text-white border-primary'

                          : 'bg-white text-gray-700 border-gray-200 hover:border-primary'

                      }`}

                    >

                      {v.label}

                    </button>

                  ))}

                </div>

              </div>

            )}



            {/* Qty + Add to cart */}

            <div className="flex items-center gap-3">

              <label className="text-sm font-medium text-gray-700">Số lượng:</label>

              <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden">

                <button

                  type="button"

                  onClick={() => setQty((q) => Math.max(1, q - 1))}

                  className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 text-gray-600 font-bold transition-colors text-lg">−</button>

                <input

                  type="number"

                  inputMode="numeric"

                  min={1}

                  value={qty}

                  onChange={(e) => {

                    const raw = e.target.value

                    if (raw === '') return

                    const n = Math.floor(Number(raw) || 1)

                    setQty(Math.max(1, n))

                  }}

                  onBlur={(e) => {

                    const raw = e.target.value

                    const n = Math.floor(Number(raw) || 1)

                    setQty(Math.max(1, n))

                  }}

                  className="w-16 h-10 text-center text-sm font-bold border-x border-gray-200 outline-none focus:ring-2 focus:ring-primary/30"

                />

                <button

                  type="button"

                  onClick={() => setQty((q) => {

                    return q + 1

                  })}

                  className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 text-gray-600 font-bold transition-colors text-lg">+</button>

              </div>

            </div>

            </div>



            {/* Chính sách giao hàng — nội dung từ poster chính sách (12/2026); chuyển lên đây thay note vận chuyển; lắp đặt đã chuyển sang cột trái cùng bảo trì */}

            <div className="border-t border-gray-100 pt-4 mb-5 order-6">

              <h2 className="text-xl font-bold text-gray-800 mb-6">Chính sách giao hàng</h2>

              <div className="grid gap-5 mb-5">

                <div className="rounded-2xl border border-gray-200 p-5">

                  <h3 className="font-bold text-gray-800 text-sm mb-3"><UiIcon name="truck" className="mr-1.5 h-4 w-4" />Nhà bán tự vận chuyển</h3>

                  <ul className="space-y-2.5 text-xs sm:text-sm text-gray-600 leading-relaxed">

                    <li className="flex items-start gap-2"><span className="text-primary mt-0.5">•</span>Khu vực TP.HCM (Bình Dương): Miễn phí giao hàng, thời gian giao hàng trong ngày hoặc 1–3 ngày tùy sản phẩm và khu vực giao hàng.</li>

                    <li className={shipOpen ? 'flex items-start gap-2' : 'hidden'}><span className="text-primary mt-0.5">•</span>Một số khu vực TP.HCM (Bình Dương) – tỉnh lân cận: Khách hàng liên hệ chatbot để được báo phí cụ thể.</li>

                    <li className={shipOpen ? 'flex items-start gap-2' : 'hidden'}><span className="text-primary mt-0.5">•</span>Đồng kiểm tra hàng hóa ngay tại thời điểm giao hàng.</li>

                    <li className={shipOpen ? 'flex items-start gap-2' : 'hidden'}><span className="text-primary mt-0.5">•</span>Giao hàng lên lầu có thang máy: miễn phí (chung cư nếu phải xuống hầm sẽ có phụ phí xuống hầm). Giao hàng lên lầu không có thang máy: có phụ phí khiêng vác lên lầu.</li>

                  </ul>

                </div>

                <div className="rounded-2xl border border-gray-200 p-5">

                  <h3 className="font-bold text-gray-800 text-sm mb-3"><UiIcon name="shopping-bag" className="mr-1.5 h-4 w-4" />ĐVVC Shopee – Giao hàng cồng kềnh</h3>

                  <ul className="space-y-2.5 text-xs sm:text-sm text-gray-600 leading-relaxed">

                    <li className="flex items-start gap-2"><span className="text-primary mt-0.5">•</span>ĐVVC Shopee giao hàng toàn quốc: thời gian dự kiến sẽ hiển thị trên đơn hàng.</li>

                    <li className={shipOpen ? 'flex items-start gap-2' : 'hidden'}><span className="text-primary mt-0.5">•</span>ĐVVC Shopee chỉ giao hàng, không đồng kiểm hàng hóa, không mang vào nhà, không hỗ trợ mang lên lầu, không lắp đặt.</li>

                    <li className={shipOpen ? 'flex items-start gap-2' : 'hidden'}><span className="text-primary mt-0.5">•</span>Khách hàng vui lòng quay lại video đầy đủ quá trình khui kiểm hàng hóa (không cắt ghép, ngắt riêng từng đoạn) để được đảm bảo quyền lợi mua hàng.</li>

                  </ul>

                </div>

              </div>

              <button type="button" onClick={() => setShipOpen((v) => !v)} className="mb-5 text-sm text-primary font-semibold hover:underline">

                {shipOpen ? 'Thu gọn ▲' : 'Xem thêm ▼'}

              </button>

              <p className="mt-4 text-xs text-gray-500">

                Xem đầy đủ: <Link to="/chinh-sach-mua-hang" className="text-primary font-medium hover:underline">Chính sách mua hàng</Link>

              </p>

            </div>

            <div className="flex flex-col gap-3 order-3">

              <button

                onClick={handleAddToCart}

                className={`w-full font-bold py-3 rounded-full transition-all text-sm shadow ${

                  addedMsg ? 'bg-green-500 text-white' : 'bg-primary text-white hover:bg-primary-dark'

                }`}

              >

                {addedMsg ? '✓ Đã thêm vào giỏ hàng!' : (<><UiIcon name="cart" className="mr-1.5 h-4 w-4" />Thêm vào giỏ hàng</>)}

              </button>

              <button

                type="button"

                onClick={() => toggle(product, variantId)}

                className={`w-full font-bold py-2.5 rounded-full transition-all text-sm border-2 ${

                  inCompare

                    ? 'bg-green-50 text-green-700 border-green-400'

                    : 'bg-white text-primary border-primary hover:bg-primary-light'

                }`}

              >

                {inCompare ? '✓ Đã thêm vào so sánh' : (<><UiIcon name="scale" className="mr-1.5 h-4 w-4" />Thêm vào so sánh</>)}

              </button>

              <div className="flex gap-3">

                <a href="https://zalo.me/0397507766" target="_blank" rel="noreferrer"

                  className="flex-1 text-center border-2 border-primary text-primary font-bold py-2.5 rounded-full hover:bg-primary-light transition-colors text-sm">

                  <UiIcon name="message-circle" className="mr-1.5 h-4 w-4" />Zalo

                </a>

                <a href="tel:0938777888"

                  className="flex-1 text-center border-2 border-gray-300 text-gray-700 font-bold py-2.5 rounded-full hover:bg-gray-50 transition-colors text-sm">

                  <UiIcon name="phone" className="mr-1.5 h-4 w-4" />Gọi ngay

                </a>

              </div>

            </div>

            <p className="text-xs text-gray-400 text-center border-t border-gray-100 pt-3 order-3"><UiIcon name="sparkles" className="mr-1 h-3.5 w-3.5" />Thiết bị chính hãng – Bảo hành chính hãng – Hỗ trợ tận nơi</p>

            </div>



          </div>

        </div>

      </section>







      {/* Related products */}

      {related.length > 0 && (

        <section className="py-10 bg-gray-50">

          <div className="max-w-7xl mx-auto px-4">

            <h2 className="text-xl font-bold text-gray-800 mb-6">Sản phẩm liên quan</h2>

            <div ref={relRef} className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 fade-up ${relIn ? 'in-view' : ''}`}>

              {related.map(p => <ProductCard key={p.id} product={p} />)}

            </div>

          </div>

        </section>

      )}

      {/* B2 + B3 — Hỏi & đáp (trái) + Đặt câu hỏi & khảo sát hài lòng (phải) */}

      <section className="py-10">

        <div className="max-w-7xl mx-auto px-4">

          <div className="grid gap-6 lg:grid-cols-2 items-start">

            <PdpQA />

            <div className="space-y-6">

              <PdpAskForm product={product} />

              <PdpSurvey product={product} />

            </div>

          </div>

        </div>

      </section>

      <FacebookReels />

      <StickyBuyBar

        image={images[0]}

        name={product.name}

        price={shownPrice}

        originalPrice={detailDiscount > 0 ? formatVND(effectiveDetailOriginalPriceNum) : ''}

        discount={detailDiscount}

        addedMsg={addedMsg}

        onAddToCart={handleAddToCart}

        onBuyNow={handleBuyNow}

      />

      {lightboxIndex !== null && images.length > 0 && (

        <div

          className="fixed inset-0 z-[60] bg-black/95 flex items-center justify-center"

          onClick={() => setLightboxIndex(null)}

          onTouchStart={(e) => { lightboxTouchX.current = e.touches[0].clientX }}

          onTouchEnd={(e) => {

            if (lightboxTouchX.current === null) return

            const dx = e.changedTouches[0].clientX - lightboxTouchX.current

            lightboxTouchX.current = null

            if (dx > 50) lightboxGo(-1)

            else if (dx < -50) lightboxGo(1)

          }}

        >

          <button

            type="button"

            aria-label="Đóng"

            onClick={() => setLightboxIndex(null)}

            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 text-white text-lg flex items-center justify-center hover:bg-white/20 transition-colors"

          >

            ✕

          </button>

          {images.length > 1 && (

            <>

              <button

                type="button"

                aria-label="Ảnh trước"

                onClick={(e) => { e.stopPropagation(); lightboxGo(-1) }}

                className="absolute left-2 sm:left-4 w-10 h-10 rounded-full bg-white/10 text-white text-2xl flex items-center justify-center hover:bg-white/20 transition-colors"

              >

                ‹

              </button>

              <button

                type="button"

                aria-label="Ảnh sau"

                onClick={(e) => { e.stopPropagation(); lightboxGo(1) }}

                className="absolute right-2 sm:right-4 w-10 h-10 rounded-full bg-white/10 text-white text-2xl flex items-center justify-center hover:bg-white/20 transition-colors"

              >

                ›

              </button>

              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white/10 text-white text-xs font-semibold px-3 py-1.5 rounded-full">

                {lightboxIndex + 1} / {images.length}

              </div>

            </>

          )}

          <img

            src={cloudinaryOptimized(images[lightboxIndex], 1200)}

            alt={product.name}

            onClick={(e) => e.stopPropagation()}

            className="max-h-[85vh] max-w-[94vw] object-contain"

          />

        </div>

      )}

    </main>

  )

}



