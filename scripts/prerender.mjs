// Prerender the QMG storefront to static HTML so every route serves HTTP 200
// with real content and per-route meta tags (Google + Facebook/Zalo scrapers).
//
//   npm run prerender            -> fetch the live catalog from the API
//   node scripts/prerender.mjs --fixture scripts/catalog.fixture.json
//
// Requires the client build (dist/) and the SSR build (dist-server/) first:
//   npm run build && npm run build:ssr && node scripts/prerender.mjs
//
// The API may sleep on Render Free, so fetching retries several times.
// Writes dist/<route>/index.html for every route and dist/sitemap.xml.
//
// NOTE: the static pages are a snapshot of the catalog AT BUILD TIME.
// When staff add / remove / split products in admin, the new product URLs
// have no static page until the next deploy — they fall back to the SPA
// redirect and return HTTP 404 (bad for Google). So after a big catalog
// change, push any commit to main to redeploy and regenerate the pages
// (2026-12-05: catalog grew 67 -> 124 products, then 124 -> 137
// overnight — redeployed twice the same day to keep the static pages
// fresh; 13 new products had no static page before the second redeploy).
// (2026-12-05: 4 Sanyo slugs changed so/si -> so-si so the product
// route matches — redeploy to prerender the 4 new URLs).
// (2026-12-07: catalog grew 164 -> 168 products (2 Electrolux, 2 Samsung)
// — redeploy to prerender the 4 new product pages and update the sitemap).
// (2026-12-07: catalog grew 168 -> 188 products (12 Mitsubishi Electric,
// 7 Mitsubishi Heavy, 1 Samsung) — redeploy to prerender the 20 new
// product pages and update the sitemap).
// (2026-12-08: 2 brand slugs fixed 'mitsubishi electric' and 'mitsubishi
// heavy industries' -> hyphenated; catalog grew 191 -> 196 products
// (3 Mitsubishi Heavy YZP, 4 Mitsubishi Heavy YXS, 1 Reetech) — redeploy
// to prerender the 2 fixed brand pages, the 8 new product pages, and
// update the sitemap).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const DIST = path.join(ROOT, 'dist')
const SITE = 'https://dienmayqmg.com'

const args = process.argv.slice(2)
const fixtureIdx = args.indexOf('--fixture')
const fixturePath = fixtureIdx >= 0 ? args[fixtureIdx + 1] : null

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

async function fetchJson(url, headers, attempts = 6) {
  let lastErr
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(30000),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return await res.json()
    } catch (err) {
      lastErr = err
      console.log(`  [${i}/${attempts}] ${url} failed: ${err.message}`)
      if (i < attempts) await sleep(10000)
    }
  }
  throw lastErr
}

async function loadCatalog() {
  if (fixturePath) {
    console.log(`Using fixture catalog: ${fixturePath}`)
    return JSON.parse(fs.readFileSync(path.resolve(ROOT, fixturePath), 'utf8'))
  }
  // Build-time catalog fetch bypasses Cloudflare on purpose: Bot Fight Mode
  // blocks the GitHub Actions runner (datacenter IP, non-browser fetch)
  // with 403, so the prerender fetches the backend directly. Runtime
  // traffic is unaffected — the live site still calls api.dienmayqmg.com
  // (VITE_API_URL) through Cloudflare. Override with PRERENDER_API_URL.
  const apiUrl = (process.env.PRERENDER_API_URL || 'https://admin-qmg-781411027770.asia-southeast1.run.app').replace(
    /\/$/,
    '',
  )
  const apiKey = process.env.VITE_API_KEY || ''
  if (!apiKey) {
    console.log(
      'No VITE_API_KEY set — skipping prerender (SPA shell only). ' +
        'Set VITE_API_KEY or pass --fixture to prerender.',
    )
    return null
  }
  const headers = apiKey ? { 'x-admin-api-key': apiKey } : {}
  console.log(`Fetching catalog from ${apiUrl} ...`)
  // Sequential: the first request wakes Render Free, the rest are fast.
  const products = await fetchJson(`${apiUrl}/api/products`, headers)
  const categories = await fetchJson(`${apiUrl}/api/categories`, headers)
  const subcategories = await fetchJson(`${apiUrl}/api/subcategories`, headers)
  const projects = await fetchJson(`${apiUrl}/api/projects`, headers)
  const reels = await fetchJson(`${apiUrl}/api/reels`, headers)
  const projectPhotos = await fetchJson(`${apiUrl}/api/project-photos`, headers)
  const articles = await fetchJson(`${apiUrl}/api/articles`, headers)
  // The sale-banner endpoint may not be deployed yet — never fail the build for it.
  let saleBanner = null
  try {
    saleBanner = await fetchJson(`${apiUrl}/api/sale-banner`, headers)
  } catch {
    console.log('  sale-banner endpoint not available yet — skipping (client fetches it live)')
  }
  return { products, categories, subcategories, projects, reels, projectPhotos, articles, saleBanner }
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function escapeXml(s) {
  return escapeHtml(s).replace(/'/g, '&apos;')
}

// Replace the content="..." of the first <meta> tag containing `key`
// (e.g. 'name="description"' or 'property="og:title"'), any attribute order.
function setMetaContent(html, key, value) {
  return html.replace(/<meta[^>]*>/gi, (tag) => {
    if (!tag.includes(key)) return tag
    return tag.replace(/content="[^"]*"/, `content="${escapeHtml(value)}"`)
  })
}

function removeMeta(html, key) {
  return html.replace(new RegExp(`<meta[^>]*${key}[^>]*>\\s*`, 'gi'), '')
}

function injectPage(template, rendered, meta, catalog, defaultOgImage) {
  let out = template

  // Rendered app HTML.
  if (!out.includes('<div id="root"></div>')) {
    throw new Error('Template dist/index.html has no <div id="root"></div>')
  }
  out = out.replace('<div id="root"></div>', `<div id="root">${rendered}</div>`)

  // Head meta.
  out = out.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(meta.title)}</title>`)
  out = setMetaContent(out, 'name="description"', meta.description)
  out = setMetaContent(out, 'name="robots"', meta.robots)
  out = setMetaContent(out, 'property="og:title"', meta.title)
  out = setMetaContent(out, 'property="og:description"', meta.description)
  out = setMetaContent(out, 'property="og:url"', meta.canonical)
  out = setMetaContent(out, 'property="og:image"', meta.ogImage)
  out = setMetaContent(out, 'property="og:type"', meta.ogType)
  out = setMetaContent(out, 'name="twitter:title"', meta.title)
  out = setMetaContent(out, 'name="twitter:description"', meta.description)
  out = setMetaContent(out, 'name="twitter:image"', meta.ogImage)
  // og:image:width/height only describe the 1200x630 banner, not product photos.
  if (meta.ogImage !== defaultOgImage) {
    out = removeMeta(out, 'property="og:image:width"')
    out = removeMeta(out, 'property="og:image:height"')
  }

  // Canonical link.
  if (/<link[^>]*rel="canonical"/.test(out)) {
    out = out.replace(
      /<link[^>]*rel="canonical"[^>]*>/,
      `<link rel="canonical" href="${meta.canonical}" />`,
    )
  } else {
    out = out.replace(
      '</head>',
      `  <link rel="canonical" href="${meta.canonical}" />\n  </head>`,
    )
  }

  // Product JSON-LD + preloaded catalog (for client hydration).
  const extra = []
  if (meta.jsonLd) {
    extra.push(
      `  <script type="application/ld+json">${JSON.stringify(meta.jsonLd)}</script>`,
    )
  }
  const safeCatalog = JSON.stringify(catalog).replace(/</g, '\\u003c')
  extra.push(`  <script>window.__CATALOG__=${safeCatalog}</script>`)
  out = out.replace('</head>', `${extra.join('\n')}\n  </head>`)

  return out
}

// Real <lastmod> dates for the sitemap. Google ignores lastmod that is
// clearly not real (e.g. every URL stamped with the deploy date), so
// each entry carries the page's actual modified date from the data —
// product updatedAt/createdAt (audit stamping), the article's own
// date, the newest product in a category — and entries with no real
// date omit <lastmod> entirely. Never fake it.
function isoDateVN(value) {
  if (!value) return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  // en-CA formats as YYYY-MM-DD; Asia/Ho_Chi_Minh is the shop's
  // calendar day (audit timestamps are stored in UTC).
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(d)
}
// Article dates are stored dd/mm/yyyy.
function articleDate(value) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(value || ''))
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null
}
function productDate(p) {
  return isoDateVN(p?.updatedAt || p?.createdAt)
}
function maxDate(dates) {
  const list = dates.filter(Boolean).sort()
  return list.length ? list[list.length - 1] : null
}

function buildSitemap(entries) {
  // Trailing slash on every <loc>: GitHub Pages 301-redirects the
  // no-slash form of each prerendered directory route to the slash
  // form, so the sitemap must list the URL that returns 200 directly
  // (matching the canonical / og:url from src/lib/seo.js).
  const urls = entries
    .map((e) => {
      const loc = `${SITE}${e.path === '/' ? '/' : `${e.path}/`}`
      const lastmod = e.lastmod ? `\n    <lastmod>${e.lastmod}</lastmod>` : ''
      return `  <url>\n    <loc>${loc}</loc>${lastmod}\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`
    })
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}

async function main() {
  const templatePath = path.join(DIST, 'index.html')
  if (!fs.existsSync(templatePath)) {
    throw new Error('dist/index.html not found — run `npm run build` first')
  }
  const template = fs.readFileSync(templatePath, 'utf8')

  const catalog = await loadCatalog()
  if (!catalog) return
  const products = Array.isArray(catalog.products) ? catalog.products : []
  const categories = Array.isArray(catalog.categories) ? catalog.categories : []
  const subcategories = Array.isArray(catalog.subcategories)
    ? catalog.subcategories
    : []
  console.log(
    `Catalog: ${products.length} products, ${categories.length} categories, ${subcategories.length} subcategories`,
  )

  const { render } = await import(
    pathToFileURL(path.join(ROOT, 'dist-server', 'entry-server.js')).href
  )
  const { metaForRoute, OG_IMAGE_DEFAULT } = await import(
    pathToFileURL(path.join(ROOT, 'src', 'lib', 'seo.js')).href
  )
  const { cloudinaryOptimized } = await import(
    pathToFileURL(path.join(ROOT, 'src', 'lib', 'cloudinary.js')).href
  )
  const { minPriceNum, saleInfo } = await import(
    pathToFileURL(path.join(ROOT, 'src', 'lib', 'search.js')).href
  )
  const { hpOptions } = await import(
    pathToFileURL(path.join(ROOT, 'src', 'lib', 'categoryFilters.js')).href
  )
  const { parentSlugOfProduct, categoryKeysOf, subOfProduct } = await import(
    pathToFileURL(path.join(ROOT, 'src', 'lib', 'subcategory.js')).href
  )

  // Per-route catalog (lazy catalog, 12/2026): the static HTML used to embed
  // the FULL catalog (~600KB) in window.__CATALOG__ on every page, and the
  // client re-downloaded it via the API on mount. Now each route embeds
  // only the products it needs for first paint; the client fetches the
  // rest on demand (single product / paginated list). Categories,
  // subcategories and site content are small and stay whole.
  const byIdAsc = (a, b) => (Number(a?.id) || 0) - (Number(b?.id) || 0)
  // Parent category slug of a product. product.category is the
  // subcategory int id (or the old slug) — parentSlugOfProduct matches
  // either form.
  const parentOf = (p) => parentSlugOfProduct(subcategories, p) || p?.category || ''
  // Cheapest product (by min price) in a parent category, for the homepage
  // CategoryNav photo + "Từ ..." price.
  function cheapestInParent(parentSlug) {
    const list = products.filter((p) => parentOf(p) === parentSlug)
    if (!list.length) return null
    return [...list].sort((a, b) => minPriceNum(a) - minPriceNum(b))[0] || null
  }
  // Per-parent-category stats for the homepage CategoryNav
  // ({ [parentSlug]: { count, minPrice, photo } }).
  const categoryStats = {}
  // Product count per parent category / subcategory (0 included):
  // drives the empty-category SEO rule (noindex + out of the sitemap
  // while a category has no products; back automatically once staff
  // add the first product and deploy). Embedded in every page's
  // catalog so the client SeoHead reaches the same robots decision.
  const categoryCounts = {}
  // Newest product date per parent category / subcategory: the
  // category page's real <lastmod> (its content changes when its
  // products change).
  const categoryLastmod = {}
  for (const c of categories) {
    if (c.isService) continue
    const list = products.filter((p) => parentOf(p) === c.slug)
    categoryCounts[c.slug] = list.length
    categoryLastmod[c.slug] = maxDate(list.map(productDate))
    if (!list.length) continue
    const cheapest = [...list].sort((a, b) => minPriceNum(a) - minPriceNum(b))[0]
    const minPrice = minPriceNum(cheapest)
    const photo = (Array.isArray(cheapest.images) && cheapest.images[0]) || cheapest.image || null
    categoryStats[c.slug] = { count: list.length, minPrice, photo }
  }
  const subcategoryCounts = {}
  const subcategoryLastmod = {}
  for (const s of subcategories) subcategoryCounts[s.slug] = 0
  for (const p of products) {
    const sub = subOfProduct(subcategories, p)
    if (sub) {
      subcategoryCounts[sub.slug] += 1
      const d = productDate(p)
      if (d && (!subcategoryLastmod[sub.slug] || d > subcategoryLastmod[sub.slug])) {
        subcategoryLastmod[sub.slug] = d
      }
    }
  }
  function pageCatalogFor(routePath) {
    const base = {
      categories,
      subcategories,
      projects: catalog.projects || [],
      reels: catalog.reels || [],
      projectPhotos: catalog.projectPhotos || [],
      articles: catalog.articles || [],
      saleBanner: catalog.saleBanner || null,
      categoryStats,
      categoryCounts,
      subcategoryCounts,
    }
    // Homepage: featured (all) + top bestsellers + on-sale products +
    // one cheapest per parent category + one may-lanh product per HP
    // (so the room-area guide links are correct on first paint) + the
    // Noel event models while that event runs (24–25/12/2026, +07).
    if (routePath === '/') {
      const byId = new Map()
      const add = (p) => { if (p && p.slug && !byId.has(p.slug)) byId.set(p.slug, p) }
      if (Date.now() <= Date.parse('2026-12-25T23:59:59+07:00')) {
        for (const id of [14, 13, 26, 16, 28]) {
          add(products.find((p) => Number(p.id) === id))
        }
      }
      for (const p of products.filter((p) => p.featured)) add(p)
      const best = [...products]
        .filter((p) => (Number(p.soldCount) || 0) > 0)
        .sort((a, b) => (Number(b.soldCount) || 0) - (Number(a.soldCount) || 0))
        .slice(0, 8)
      for (const p of best) add(p)
      for (const p of products.filter((p) => saleInfo(p).discount > 0)) add(p)
      for (const c of categories) {
        if (c.isService) continue
        add(cheapestInParent(c.slug))
      }
      const mayLanh = products.filter((p) => parentSlugOfProduct(subcategories, p) === 'may-lanh')
      // One may-lanh product per HP value present (room-area guide).
      const hpIds = hpOptions(mayLanh).map((h) => h.id)
      for (const hpId of hpIds) {
        const one = mayLanh.find((p) => hpOptions([p]).some((h) => h.id === hpId))
        add(one)
      }
      return { ...base, products: [...byId.values()].sort(byIdAsc) }
    }
    // Product detail: the product itself + up to 4 same-brand products
    // (the "related" row).
    if (routePath.startsWith('/san-pham/')) {
      const slug = routePath.slice('/san-pham/'.length)
      const product = products.find((p) => p.slug === slug)
      const related = product
        ? products.filter((p) => p.category === product.category && p.slug !== slug).slice(0, 4)
        : []
      return { ...base, products: product ? [product, ...related] : [] }
    }
    // Category / brand page: the first 20 products in that category, in
    // the same order the API returns for page 1 (default sort = id order).
    const catSlug = routePath.slice(1)
    const isCategoryRoute =
      categories.some((c) => c.slug === catSlug) ||
      subcategories.some((s) => s.slug === catSlug)
    if (isCategoryRoute) {
      // A product belongs when its category matches one of the page's
      // subcategories — categoryKeysOf covers both the int id (after the
      // 12/2026 migration) and the old slug form — or the parent slug
      // itself (legacy/service products).
      const allowed = new Set([catSlug])
      const parent = categories.find((c) => c.slug === catSlug)
      if (parent) {
        for (const s of subcategories) {
          if (s.parentSlug === catSlug) for (const k of categoryKeysOf(s)) allowed.add(k)
        }
      } else {
        const brand = subcategories.find((s) => s.slug === catSlug)
        if (brand) for (const k of categoryKeysOf(brand)) allowed.add(k)
      }
      const list = products
        .filter((p) => allowed.has(String(p?.category)))
        .sort(byIdAsc)
        .slice(0, 20)
      return { ...base, products: list }
    }
    // All other routes (compare, news, articles, projects, about,
    // policies, checkout): no products needed for first paint.
    return { ...base, products: [] }
  }

  // Routes to prerender. /tim-kiem (query-driven, noindex) and /admin/* stay
  // SPA-only via the 404.html fallback.
  const routes = [{ path: '/', changefreq: 'weekly', priority: '1.0' }]
  // Homepage <lastmod>: newest product update in the catalog — the
  // homepage embeds featured/bestseller products and prices, so it
  // changes when the catalog does.
  const sitemap = [
    {
      path: '/',
      changefreq: 'weekly',
      priority: '1.0',
      lastmod: maxDate(products.map(productDate)),
    },
  ]
  // Empty categories stay prerendered (menu links, HTTP 200) but leave
  // the sitemap and carry noindex,follow (see src/lib/seo.js) until
  // they have products. The service category is real content and
  // always stays in.
  const excludedFromSitemap = []
  for (const c of categories.filter((c) => !c.isService)) {
    routes.push({ path: `/${c.slug}`, changefreq: 'weekly', priority: '0.9' })
    if ((categoryCounts[c.slug] || 0) > 0) {
      sitemap.push({
        path: `/${c.slug}`,
        changefreq: 'weekly',
        priority: '0.9',
        lastmod: categoryLastmod[c.slug],
      })
    } else {
      excludedFromSitemap.push(`/${c.slug}`)
    }
  }
  const serviceCat = categories.find((c) => c.isService)
  if (serviceCat) {
    routes.push({ path: `/${serviceCat.slug}`, changefreq: 'monthly', priority: '0.7' })
    sitemap.push({ path: `/${serviceCat.slug}`, changefreq: 'monthly', priority: '0.7' })
  }
  for (const s of subcategories) {
    routes.push({ path: `/${s.slug}`, changefreq: 'weekly', priority: '0.8' })
    if ((subcategoryCounts[s.slug] || 0) > 0) {
      sitemap.push({
        path: `/${s.slug}`,
        changefreq: 'weekly',
        priority: '0.8',
        lastmod: subcategoryLastmod[s.slug],
      })
    } else {
      excludedFromSitemap.push(`/${s.slug}`)
    }
  }
  if (excludedFromSitemap.length) {
    console.log(
      `Sitemap: excluded ${excludedFromSitemap.length} empty category pages (noindex): ${excludedFromSitemap.join(' ')}`,
    )
  }
  for (const p of products) {
    routes.push({ path: `/san-pham/${p.slug}`, changefreq: 'weekly', priority: '0.8' })
    sitemap.push({
      path: `/san-pham/${p.slug}`,
      changefreq: 'weekly',
      priority: '0.8',
      lastmod: productDate(p),
    })
  }
  // Static pages have no real modified date in the data — omit
  // <lastmod> rather than fake one. The projects page is the
  // exception: its content is the projects data, which carries
  // audit updatedAt stamps.
  const projectsLastmod = maxDate(
    (Array.isArray(catalog.projects) ? catalog.projects : []).map((pr) =>
      isoDateVN(pr?.updatedAt || pr?.createdAt),
    ),
  )
  for (const p of ['/gioi-thieu', '/cong-trinh-da-thi-cong', '/chinh-sach-bao-mat', '/chinh-sach-mua-hang']) {
    routes.push({ path: p, changefreq: 'monthly', priority: '0.6' })
    sitemap.push({
      path: p,
      changefreq: 'monthly',
      priority: '0.6',
      lastmod: p === '/cong-trinh-da-thi-cong' ? projectsLastmod : null,
    })
  }
  const { ARTICLES } = await import(
    pathToFileURL(path.join(ROOT, 'src', 'lib', 'articles.js')).href
  )
  routes.push({ path: '/tin-tuc', changefreq: 'weekly', priority: '0.7' })
  sitemap.push({
    path: '/tin-tuc',
    changefreq: 'weekly',
    priority: '0.7',
    // News list changes when the newest article does.
    lastmod: maxDate(ARTICLES.map((a) => articleDate(a.date))),
  })
  for (const a of ARTICLES) {
    routes.push({ path: `/tin-tuc/${a.slug}`, changefreq: 'monthly', priority: '0.7' })
    sitemap.push({
      path: `/tin-tuc/${a.slug}`,
      changefreq: 'monthly',
      priority: '0.7',
      lastmod: articleDate(a.date),
    })
  }
  routes.push({ path: '/checkout', changefreq: 'monthly', priority: '0.4' })
  // Compare page (tool page, not in the sitemap — same as /checkout).
  // Prerenders the empty state; the table is URL-driven (?sp=...).
  routes.push({ path: '/so-sanh', changefreq: 'monthly', priority: '0.4' })

  let count = 0
  for (const route of routes) {
    // Per-route catalog for first paint (lazy catalog): the SSR render and
    // the embedded window.__CATALOG__ get only this route's products, not
    // the full ~600KB catalog. Meta tags still use the full catalog so
    // og:image / JSON-LD stay correct for every route.
    const pageCatalog = pageCatalogFor(route.path)
    const meta = metaForRoute(route.path, { ...catalog, categoryCounts, subcategoryCounts })
    const rendered = render(route.path, pageCatalog)
    const page = injectPage(template, rendered, meta, pageCatalog, OG_IMAGE_DEFAULT)
    const outPath =
      route.path === '/'
        ? path.join(DIST, 'index.html')
        : path.join(DIST, route.path, 'index.html')
    fs.mkdirSync(path.dirname(outPath), { recursive: true })
    fs.writeFileSync(outPath, page)
    count++
  }
  console.log(`Prerendered ${count} routes into dist/`)

  const sitemapXml = buildSitemap(sitemap)
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), sitemapXml)
  const withLastmod = sitemap.filter((e) => e.lastmod).length
  console.log(
    `Wrote dist/sitemap.xml (${sitemap.length} URLs, ${withLastmod} with real lastmod, ${sitemap.length - withLastmod} without)`,
  )

  // Sanity: the default og image must be the banner, and no page may still
  // contain the client loading placeholder as its only content.
  const home = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8')
  // The default og image is served optimized (f_auto,q_auto,w_1200), so
  // the homepage must contain the optimized default banner URL.
  const defaultOg = cloudinaryOptimized(OG_IMAGE_DEFAULT, 1200)
  if (!home.includes(defaultOg)) {
    throw new Error('Homepage is missing the default og image')
  }
  console.log('Done.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
