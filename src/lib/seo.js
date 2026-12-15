import { formatVND } from './price.js'
import { minPriceNum } from './search.js'
import { getArticle } from './articles.js'
import { subOfProduct, subBySlug, parentSlugOfProduct, productInSub } from './subcategory.js'
import { cloudinaryOptimized } from './cloudinary.js'

// Shared SEO metadata for one route. Pure functions (no React, no DOM) so
// both the client SeoHead and the Node prerender script can use them.
export const SITE = 'https://dienmayqmg.com'
export const OG_IMAGE_DEFAULT = 'https://res.cloudinary.com/dflar7nvn/image/upload/v1796114282/qmg/products/gaxyeanhsbkfy9eju5dp.jpg' // Cloudinary (cache 30 ngày), thay cho /og-banner.jpg trên GitHub Pages (10 phút)
export const INDEX_ROBOTS =
  'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1'
export const NOINDEX_ROBOTS = 'noindex,nofollow'
// Empty category pages and utility pages (checkout, compare): out of
// the index, but links still followed.
export const NOINDEX_FOLLOW_ROBOTS = 'noindex,follow'

const DEFAULT_DESC =
  'QMG HVAC – Giải pháp điện lạnh toàn diện: cung cấp, tư vấn, thiết kế, thi công và bảo trì hệ thống điều hòa không khí chính hãng. Hotline: 0938 777 888.'

const STATIC_ROUTES = {
  '/': {
    title: 'QMG HVAC – Giải Pháp Điện Lạnh Toàn Diện',
    description: DEFAULT_DESC,
  },
  '/daikin': {
    title: 'Máy Lạnh Daikin Chính Hãng | QMG HVAC',
    description:
      'Cung cấp, lắp đặt máy lạnh Daikin chính hãng. Tư vấn miễn phí, bảo hành chính hãng, thi công chuẩn kỹ thuật HVAC.',
  },
  '/midea': {
    title: 'Máy Lạnh Midea Chính Hãng | QMG HVAC',
    description:
      'Cung cấp, lắp đặt máy lạnh Midea chính hãng. Giá tốt, bảo hành chính hãng, thi công chuẩn kỹ thuật HVAC.',
  },
  '/mitsubishi': {
    title: 'Máy Lạnh Mitsubishi Chính Hãng | QMG HVAC',
    description:
      'Cung cấp, lắp đặt máy lạnh Mitsubishi chính hãng. Tư vấn miễn phí, bảo hành chính hãng, thi công chuẩn kỹ thuật HVAC.',
  },
  '/toshiba': {
    title: 'Máy Lạnh Toshiba Chính Hãng | QMG HVAC',
    description:
      'Cung cấp, lắp đặt máy lạnh Toshiba chính hãng. Giá tốt, bảo hành chính hãng, thi công chuẩn kỹ thuật HVAC.',
  },
  '/panasonic': {
    title: 'Máy Lạnh Panasonic Chính Hãng | QMG HVAC',
    description:
      'Cung cấp, lắp đặt máy lạnh Panasonic chính hãng. Tư vấn miễn phí, bảo hành chính hãng, thi công chuẩn kỹ thuật HVAC.',
  },
  '/dich-vu': {
    title: 'Dịch Vụ HVAC | QMG HVAC',
    description:
      'Dịch vụ thi công lắp đặt, bảo trì, vệ sinh máy lạnh và hệ thống HVAC toàn diện cho nhà ở, văn phòng và công trình.',
  },
  // Utility pages: prerendered so they return 200, but thin /
  // transactional content that must stay out of search results (same
  // rationale as the empty categories). Customers still check out and
  // share compare links (?sp=...) normally; robots.txt deliberately
  // has no Disallow for them — blocking the crawl would stop Google
  // reading this noindex tag.
  '/checkout': {
    title: 'Xác nhận đơn hàng | QMG HVAC',
    description:
      'Xác nhận đơn hàng máy lạnh, tư vấn lắp đặt và giao hàng tận nơi bởi QMG HVAC.',
    robots: NOINDEX_FOLLOW_ROBOTS,
  },
  '/so-sanh': {
    title: 'So Sánh Máy Lạnh | QMG HVAC',
    description:
      'So sánh máy lạnh theo công suất, gas, diện tích sử dụng, độ ồn và giá — tối đa 3 sản phẩm cùng loại.',
    robots: NOINDEX_FOLLOW_ROBOTS,
  },
  '/chinh-sach-bao-mat': {
    title: 'Chính Sách Bảo Mật | QMG HVAC',
    description:
      'Chính sách bảo mật thông tin khách hàng của QMG HVAC đối với website, form liên hệ và đơn hàng.',
  },
  '/chinh-sach-mua-hang': {
    title: 'Chính Sách Mua Hàng | QMG HVAC',
    description:
      'Chính sách đặt hàng, thanh toán, giao hàng, bảo hành và đổi trả của Quang Minh Group HVAC.',
    ogImage:
      cloudinaryOptimized('https://res.cloudinary.com/dflar7nvn/image/upload/v1785810842/qmg/products/w9upjxixuqhaqh3reboa.png', 1200),
  },
  '/gioi-thieu': {
    title: 'Giới Thiệu Công Ty | QMG HVAC – Quang Minh Group',
    description:
      'Quang Minh Group HVAC – chuyên gia giải pháp điều hòa không khí: cung cấp, thi công, bảo trì hệ thống HVAC chính hãng tại Bình Dương và toàn quốc.',
    ogImage:
      cloudinaryOptimized('https://res.cloudinary.com/dflar7nvn/image/upload/v1785740294/qmg/products/owkwpgq0kxwu3xvwyqbk.png', 1200),
  },
  '/cong-trinh-da-thi-cong': {
    title: 'Các Công Trình Đã Thi Công | QMG HVAC',
    description:
      'Xem các công trình lắp đặt máy lạnh, giao hàng và bảo dưỡng thực tế của QMG HVAC: xưởng VinFast Minh Quân, showroom, nhà hàng, khách sạn và nhà ở.',
  },
  '/tin-tuc': {
    title: 'Tin Tức – Kiến Thức HVAC & Điện Lạnh | QMG HVAC',
    description:
      'Kinh nghiệm chọn máy, sử dụng, vệ sinh và bảo trì máy lạnh, tủ lạnh, hệ thống HVAC — chia sẻ thực tế từ đội ngũ kỹ thuật QMG HVAC.',
  },
}

function stripTrailingSlash(p) {
  if (!p || p === '/') return '/'
  return p.endsWith('/') ? p.slice(0, -1) : p
}

function productImage(product) {
  return (
    (Array.isArray(product.images) && product.images[0]) || product.image || null
  )
}

function firstProductImage(products, predicate) {
  const p = products.find(predicate)
  return p ? productImage(p) : null
}

// Returns { title, description, canonical, robots, ogImage, ogType, jsonLd }.
// Collapse a multi-line admin description into one line for the meta tag,
// cutting at a word boundary near 160 characters.
function collapseDescription(text) {
  const flat = text.replace(/\s+/g, ' ').trim()
  if (flat.length <= 160) return flat
  return flat.slice(0, 160).replace(/\s+\S*$/, '')
}

// Article dates are stored dd/mm/yyyy (admin entry format, also what
// the article page displays); schema.org datePublished must be ISO
// (YYYY-MM-DD) or Google cannot read it. Same conversion the sitemap
// lastmod uses. Unparseable dates are omitted rather than faked.
function isoArticleDate(date) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(date || '').trim())
  return m ? `${m[3]}-${m[2]}-${m[1]}` : undefined
}

// BreadcrumbList mirroring the visible breadcrumb trail, so Google can
// show the category path in search results instead of the raw URL.
// Items are { name, url } with trailing-slash canonical URLs; levels
// match what the page actually displays (never invented).
function breadcrumbJsonLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  }
}

// Brand page trail: Trang chủ / <danh mục cha> / <hãng> (CategoryPage
// hero). The hero renders the parent name from its slug ("may lanh"
// capitalised by CSS); the schema uses the category's real label
// ("Máy Lạnh") — same trail, same URLs, proper Vietnamese name.
function brandBreadcrumb(brand, categories, canonical) {
  const parent = categories.find((c) => c.slug === brand.parentSlug)
  const parentName =
    parent?.label ||
    brand.parentSlug
      .replace(/-/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase())
  return breadcrumbJsonLd([
    { name: 'Trang chủ', url: `${SITE}/` },
    { name: parentName, url: `${SITE}/${brand.parentSlug}/` },
    { name: brand.label, url: canonical },
  ])
}

export function metaForRoute(pathname, catalog = {}) {
  const products = Array.isArray(catalog.products) ? catalog.products : []
  const categories = Array.isArray(catalog.categories) ? catalog.categories : []
  const subcategories = Array.isArray(catalog.subcategories)
    ? catalog.subcategories
    : []
  const path = stripTrailingSlash(pathname)
  // Trailing slash: GitHub Pages serves every prerendered route from a
  // directory (dist/<route>/index.html) and 301-redirects the no-slash
  // form to the slash form. The canonical / og:url / JSON-LD offer URL
  // must name the URL that actually returns 200, otherwise the canonical
  // points at a redirect (wasted crawl, split signals, Search Console
  // "Page with redirect"). Internal <Link> targets stay slash-less —
  // client-side navigation never hits the server.
  const canonical = path === '/' ? `${SITE}/` : `${SITE}${path}/`
  // Empty category pages (0 products — e.g. tu-lanh / comfee while the
  // shop only stocks may-lanh) are thin content: they stay reachable
  // from the menu (HTTP 200) but leave Google's index and the sitemap
  // (the prerender excludes them there) until staff add the first
  // product and deploy. Emptiness is data-driven, never a hardcoded
  // slug list: the prerender passes authoritative counts
  // (categoryCounts / subcategoryCounts, also embedded in
  // window.__CATALOG__ so the client SeoHead reaches the same robots
  // decision instead of overwriting the prerendered noindex); the
  // products-based check is only a fallback when no counts are known.
  // The service category (dich-vu) is real content, never noindexed.
  const routeSlug = path.slice(1)
  let emptyCategory = false
  if (routeSlug && !routeSlug.includes('/')) {
    const catParent = categories.find((c) => !c.isService && c.slug === routeSlug)
    const catBrand = catParent ? null : subBySlug(subcategories, routeSlug)
    if (catParent) {
      const counts = catalog.categoryCounts
      emptyCategory =
        counts && typeof counts[routeSlug] === 'number'
          ? counts[routeSlug] === 0
          : products.length > 0 &&
            !products.some(
              (p) =>
                parentSlugOfProduct(subcategories, p) === routeSlug ||
                p.category === routeSlug,
            )
    } else if (catBrand) {
      const counts = catalog.subcategoryCounts
      emptyCategory =
        counts && typeof counts[routeSlug] === 'number'
          ? counts[routeSlug] === 0
          : products.length > 0 &&
            !products.some((p) => productInSub(subcategories, p, catBrand))
    }
  }
  const base = {
    canonical,
    robots: emptyCategory ? NOINDEX_FOLLOW_ROBOTS : INDEX_ROBOTS,
    ogImage: cloudinaryOptimized(OG_IMAGE_DEFAULT, 1200),
    ogType: 'website',
    jsonLd: null,
  }

  if (STATIC_ROUTES[path]) {
    const meta = { ...base, ...STATIC_ROUTES[path] }
    // Curated brand landing pages (daikin / panasonic / ...) render
    // through CategoryPage with a visible breadcrumb — declare it
    // like every other brand page below.
    const staticBrand = routeSlug ? subBySlug(subcategories, routeSlug) : null
    if (staticBrand) {
      meta.jsonLd = brandBreadcrumb(staticBrand, categories, canonical)
    }
    return meta
  }

  if (path === '/tim-kiem') {
    return {
      ...base,
      title: 'Tìm kiếm sản phẩm | QMG HVAC',
      description:
        'Tìm máy lạnh, thương hiệu và sản phẩm điện lạnh chính hãng tại QMG HVAC.',
      robots: NOINDEX_ROBOTS,
    }
  }

  if (path.startsWith('/admin')) {
    return {
      ...base,
      title: 'Quản trị | QMG HVAC',
      description: 'Trang quản trị nội bộ.',
      robots: NOINDEX_ROBOTS,
    }
  }

  if (path.startsWith('/tin-tuc/')) {
    const slug = path.slice('/tin-tuc/'.length)
    const article = getArticle(slug)
    if (!article) {
      return {
        ...base,
        title: 'Không tìm thấy bài viết | QMG HVAC',
        description: 'Bài viết này không tồn tại hoặc đã được gỡ bỏ.',
        robots: NOINDEX_ROBOTS,
      }
    }
    return {
      ...base,
      title: `${article.title} | QMG HVAC`,
      description: collapseDescription(article.excerpt || ''),
      ogImage: article.image || OG_IMAGE_DEFAULT,
      ogType: 'article',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: article.title,
        description: collapseDescription(article.excerpt || ''),
        image: article.image || OG_IMAGE_DEFAULT,
        datePublished: isoArticleDate(article.date),
        author: { '@type': 'Organization', name: 'QMG HVAC' },
        publisher: { '@type': 'Organization', name: 'QMG HVAC' },
      },
    }
  }

  if (path.startsWith('/san-pham/')) {
    const slug = path.slice('/san-pham/'.length)
    const product = products.find((p) => p.slug === slug)
    if (!product) {
      return {
        ...base,
        title: 'Không tìm thấy sản phẩm | QMG HVAC',
        description: DEFAULT_DESC,
        robots: NOINDEX_ROBOTS,
      }
    }
    const price = minPriceNum(product)
    const brand = subOfProduct(subcategories, product)
    const image = cloudinaryOptimized(productImage(product), 1200) || cloudinaryOptimized(OG_IMAGE_DEFAULT, 1200)
    const priceText =
      price > 0 ? `Giá từ ${formatVND(price)}` : 'Liên hệ báo giá'
    const desc = product.description
      ? collapseDescription(product.description)
      : `${product.name} chính hãng — ${priceText}. Tư vấn miễn phí, lắp đặt tận nơi, bảo hành chính hãng. Hotline: 0938 777 888.`
    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      image: image.startsWith('http') ? image : `${SITE}${image}`,
      description: desc,
      ...(brand ? { brand: { '@type': 'Brand', name: brand.label } } : {}),
      // Offer only with a real price: an Offer carrying currency +
      // availability but no price ("Liên hệ báo giá" products) is
      // invalid for Google. Data-driven — offers returns on its own
      // once staff enter a price and deploy.
      ...(price > 0
        ? {
            offers: {
              '@type': 'Offer',
              url: canonical,
              priceCurrency: 'VND',
              price,
              availability: 'https://schema.org/InStock',
            },
          }
        : {}),
    }
    // Visible trail (ProductDetailPage): Trang chủ / <danh mục cha> /
    // <hãng> / <tên sản phẩm>, parent shown only when the brand
    // resolves to one.
    const parentCat = brand
      ? categories.find((c) => c.slug === brand.parentSlug)
      : null
    const breadcrumb = breadcrumbJsonLd([
      { name: 'Trang chủ', url: `${SITE}/` },
      ...(parentCat
        ? [{ name: parentCat.label, url: `${SITE}/${parentCat.slug}/` }]
        : []),
      ...(brand
        ? [{ name: brand.label, url: `${SITE}/${brand.slug}/` }]
        : []),
      { name: product.name, url: canonical },
    ])
    return {
      ...base,
      title: `${product.name} | QMG HVAC`,
      description: desc,
      ogImage: image,
      ogType: 'product',
      jsonLd: [jsonLd, breadcrumb],
    }
  }

  const slug = path.slice(1)
  const parentCat = categories.find((c) => !c.isService && c.slug === slug)
  if (parentCat) {
    const img = firstProductImage(products, (p) => {
      // product.category is the subcategory int id (or the old slug) —
      // resolve it to the brand, then compare parent slugs.
      return parentSlugOfProduct(subcategories, p) === parentCat.slug || p.category === parentCat.slug
    })
    return {
      ...base,
      title: `${parentCat.label} | QMG HVAC`,
      description:
        parentCat.description ||
        `${parentCat.label} chính hãng: cung cấp, lắp đặt, bảo trì tận nơi. Tư vấn miễn phí, bảo hành chính hãng. Hotline: 0938 777 888.`,
      ogImage: cloudinaryOptimized(img, 1200) || cloudinaryOptimized(OG_IMAGE_DEFAULT, 1200),
      // Visible trail (CategoryPage hero): Trang chủ / <danh mục cha>.
      jsonLd: breadcrumbJsonLd([
        { name: 'Trang chủ', url: `${SITE}/` },
        { name: parentCat.label, url: canonical },
      ]),
    }
  }

  const brand = subBySlug(subcategories, slug)
  if (brand) {
    const parent = categories.find((c) => c.slug === brand.parentSlug)
    const parentLabel = parent?.label || ''
    const img = firstProductImage(products, (p) => productInSub(subcategories, p, brand))
    return {
      ...base,
      title: `${parentLabel} ${brand.label} Chính Hãng | QMG HVAC`,
      description:
        brand.description ||
        `Cung cấp, lắp đặt ${parentLabel.toLowerCase()} ${brand.label} chính hãng. Tư vấn miễn phí, bảo hành chính hãng, thi công chuẩn kỹ thuật HVAC.`,
      ogImage: cloudinaryOptimized(img, 1200) || cloudinaryOptimized(OG_IMAGE_DEFAULT, 1200),
      jsonLd: brandBreadcrumb(brand, categories, canonical),
    }
  }

  return {
    ...base,
    title: 'QMG HVAC – Giải Pháp Điện Lạnh Toàn Diện',
    description: DEFAULT_DESC,
  }
}
