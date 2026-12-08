import { useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { CartProvider } from './context/CartContext'
import { CatalogProvider } from './context/CatalogContext'
import { CompareProvider, useCompare } from './context/CompareContext'
import CompareTray from './components/CompareTray'
import ComparePage from './pages/ComparePage'
import Navbar from './components/Navbar'
import SeoHead from './components/SeoHead'
import Footer from './components/Footer'
import FloatingContact from './components/FloatingContact'
import BackToTop from './components/BackToTop'
import ScrollToTop from './components/ScrollToTop'
import CartDrawer from './components/CartDrawer'
import HomePage from './pages/HomePage'
import ProductDetailPage from './pages/ProductDetailPage'
import CategoryOrService from './pages/CategoryOrService'
import CheckoutPage from './pages/CheckoutPage'
import PrivacyPolicyPage from './pages/PrivacyPolicyPage'
import PurchasePolicyPage from './pages/PurchasePolicyPage'
import AboutPage from './pages/AboutPage'
import AdminPage from './pages/AdminPage'
import AdminCategoriesPage from './pages/AdminCategoriesPage'
import AdminProductsPage from './pages/AdminProductsPage'
import AdminOrdersPage from './pages/AdminOrdersPage'
import AdminProjectsPage from './pages/AdminProjectsPage'
import AdminReelsPage from './pages/AdminReelsPage'
import AdminArticlesPage from './pages/AdminArticlesPage'
import AdminSaleBannerPage from './pages/AdminSaleBannerPage'
import GlobalLoading from './components/GlobalLoading'
import RegionGate from './components/RegionGate'
import NewsPage from './pages/NewsPage'
import ArticlePage from './pages/ArticlePage'
import SearchPage from './pages/SearchPage'
import ProjectsPage from './pages/ProjectsPage'

export function Layout() {
  const [cartOpen, setCartOpen] = useState(false)
  const { pathname } = useLocation()
  const { items: compareItems } = useCompare()
  // The admin is a separate full-screen app (its own sidebar + topbar in
  // AdminLayout, 12/2026): hide the storefront Navbar/Footer/cart/tray
  // on /admin routes so they never overlap the admin shell.
  // The tray is hidden on the compare page itself (CompareTray
  // returns null there), so the footer padding and the lifted contact
  // button only apply where the tray actually shows.
  // NOTE: GitHub Pages redirects /so-sanh to /so-sanh/ (trailing
  // slash) — compare against both, or the padding/lift stays on
  // wrongly (same gotcha as the tray's own check).
  const onComparePage = pathname === '/so-sanh' || pathname === '/so-sanh/'
  const trayVisible = compareItems.length > 0 && !onComparePage
  // On product pages the sticky buy bar sits at the bottom of the screen,
  // so the floating contact button floats above it instead of under it,
  // and the footer gets bottom padding so its copyright strip is not
  // hidden behind the bar at max scroll.
  const onProductPage = pathname.startsWith('/san-pham/')
  const isAdmin = pathname.startsWith('/admin')

  return (
    <RegionGate>
      <div className="font-sans bg-white text-gray-800">
        <ScrollToTop />
        <SeoHead />
        {!isAdmin && <Navbar onCartOpen={() => setCartOpen(true)} />}
        <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/thiet-ke-rieng" element={<Navigate to="/dich-vu" replace />} />
        <Route path="/san-pham/:slug" element={<ProductDetailPage onCartOpen={() => setCartOpen(true)} />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/chinh-sach-bao-mat" element={<PrivacyPolicyPage />} />
        <Route path="/chinh-sach-mua-hang" element={<PurchasePolicyPage />} />
        <Route path="/gioi-thieu" element={<AboutPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/admin/products" element={<AdminProductsPage />} />
        <Route path="/admin/orders" element={<AdminOrdersPage />} />
        <Route path="/admin/categories" element={<AdminCategoriesPage />} />
        <Route path="/admin/projects" element={<AdminProjectsPage />} />
        <Route path="/admin/reels" element={<AdminReelsPage />} />
        <Route path="/admin/articles" element={<AdminArticlesPage />} />
        <Route path="/admin/sale-banner" element={<AdminSaleBannerPage />} />
        <Route path="/tim-kiem" element={<SearchPage />} />
        <Route path="/so-sanh" element={<ComparePage />} />
        <Route path="/cong-trinh-da-thi-cong" element={<ProjectsPage />} />
        <Route path="/tin-tuc" element={<NewsPage />} />
        <Route path="/tin-tuc/:slug" element={<ArticlePage />} />
        <Route path="/:category" element={<CategoryOrService />} />
      </Routes>
      {!isAdmin && (
        <>
          <div className={onProductPage || trayVisible ? 'pb-20' : ''}>
            <Footer />
          </div>
          <FloatingContact lifted={onProductPage || trayVisible} />
          <BackToTop />
          <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
          <CompareTray />
        </>
      )}
      <GlobalLoading />
      </div>
    </RegionGate>
  )
}

// AppShell takes the router as a prop so the server entry can use a
// StaticRouter while the browser uses BrowserRouter.
export function AppShell({ router, catalogData }) {
  return (
    <CartProvider>
      <CatalogProvider initialData={catalogData}>
        <CompareProvider>
          {router}
        </CompareProvider>
      </CatalogProvider>
    </CartProvider>
  )
}

function App({ catalogData }) {
  return (
    <AppShell
      catalogData={catalogData}
      router={
        <BrowserRouter>
          <Layout />
        </BrowserRouter>
      }
    />
  )
}

export default App
