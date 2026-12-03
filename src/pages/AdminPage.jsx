import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { API, AdminLogin, AdminLayout, adminHeaders, adminFetch } from '../components/AdminShared'

/* ── Dashboard ── */
export default function AdminPage() {
  const [authed, setAuthed] = useState(sessionStorage.getItem('qmg_admin') === '1')
  const [stats,  setStats]  = useState({ products: null, categories: null, subcategories: null, ordersNew: null, projects: null, reels: null, articles: null })

  useEffect(() => {
    if (!authed) return
    Promise.all([
      adminFetch(`${API}/api/products`, { headers: adminHeaders() }).then(r => r.json()).catch(() => []),
      adminFetch(`${API}/api/categories`, { headers: adminHeaders() }).then(r => r.json()).catch(() => []),
      adminFetch(`${API}/api/subcategories`, { headers: adminHeaders() }).then(r => r.json()).catch(() => []),
      adminFetch(`${API}/api/orders?status=new`, { headers: adminHeaders() }).then(r => r.json()).catch(() => []),
      adminFetch(`${API}/api/projects`, { headers: adminHeaders() }).then(r => r.json()).catch(() => []),
      adminFetch(`${API}/api/reels`, { headers: adminHeaders() }).then(r => r.json()).catch(() => []),
      adminFetch(`${API}/api/articles`, { headers: adminHeaders() }).then(r => r.json()).catch(() => []),
    ]).then(([p, c, s, o, pr, re, ar]) => setStats({ products: Array.isArray(p) ? p.length : p.total ?? 0, categories: c.length, subcategories: s.length, ordersNew: Array.isArray(o) ? o.length : 0, projects: Array.isArray(pr) ? pr.length : 0, reels: Array.isArray(re) ? re.length : 0, articles: Array.isArray(ar) ? ar.length : 0 }))
  }, [authed])

  function handleAuth() { sessionStorage.setItem('qmg_admin', '1'); setAuthed(true) }

  if (!authed) return <AdminLogin onAuth={handleAuth} />

  return (
    <AdminLayout>

      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">

          <Link to="/admin/products"
            className="group bg-white rounded-2xl shadow-sm border border-gray-100 p-4 flex flex-col items-center gap-2 hover:shadow-md hover:border-primary/40 transition-all">
            <div className="text-4xl">📦</div>
            <div className="text-center">
              <div className="text-base font-bold text-gray-800 group-hover:text-primary transition-colors">Sản Phẩm</div>
              <div className="text-gray-400 text-xs mt-0.5">Thêm, sửa, xóa sản phẩm</div>
              {stats.products !== null && (
                <div className="mt-1 text-2xl font-bold text-primary">{stats.products}</div>
              )}
            </div>
            <span className="mt-auto bg-primary text-white font-bold px-4 py-1.5 rounded-lg group-hover:bg-primary-dark transition-colors text-xs w-full text-center">
              Quản lý →
            </span>
          </Link>

          <Link to="/admin/categories"
            className="group bg-white rounded-2xl shadow-sm border border-gray-100 p-4 flex flex-col items-center gap-2 hover:shadow-md hover:border-amber-400/50 transition-all">
            <div className="text-4xl">📂</div>
            <div className="text-center">
              <div className="text-base font-bold text-gray-800 group-hover:text-amber-600 transition-colors">Danh Mục</div>
              <div className="text-gray-400 text-xs mt-0.5">Thêm, sửa, xóa danh mục</div>
              {stats.categories !== null && (
                <div className="mt-1 text-2xl font-bold text-amber-500">{stats.categories}</div>
              )}
            </div>
            <span className="mt-auto bg-amber-600 text-white font-bold px-4 py-1.5 rounded-lg group-hover:bg-amber-700 transition-colors text-xs w-full text-center">
              Quản lý →
            </span>
          </Link>

          <Link to="/admin/categories"
            className="group bg-white rounded-2xl shadow-sm border border-gray-100 p-4 flex flex-col items-center gap-2 hover:shadow-md hover:border-green-400/50 transition-all">
            <div className="text-4xl">🏷️</div>
            <div className="text-center">
              <div className="text-base font-bold text-gray-800 group-hover:text-green-600 transition-colors">Thương Hiệu</div>
              <div className="text-gray-400 text-xs mt-0.5">Daikin, LG, Samsung...</div>
              {stats.subcategories !== null && (
                <div className="mt-1 text-2xl font-bold text-green-600">{stats.subcategories}</div>
              )}
            </div>
            <span className="mt-auto bg-green-600 text-white font-bold px-4 py-1.5 rounded-lg group-hover:bg-green-700 transition-colors text-xs w-full text-center">
              Quản lý →
            </span>
          </Link>

          <Link to="/admin/orders"
            className="group bg-white rounded-2xl shadow-sm border border-gray-100 p-4 flex flex-col items-center gap-2 hover:shadow-md hover:border-blue-400/50 transition-all">
            <div className="text-4xl">📋</div>
            <div className="text-center">
              <div className="text-base font-bold text-gray-800 group-hover:text-blue-600 transition-colors">Đơn Hàng</div>
              <div className="text-gray-400 text-xs mt-0.5">Đơn hàng mới cần xử lý</div>
              {stats.ordersNew !== null && (
                <div className="mt-1 text-2xl font-bold text-blue-600">{stats.ordersNew}</div>
              )}
            </div>
            <span className="mt-auto bg-blue-600 text-white font-bold px-4 py-1.5 rounded-lg group-hover:bg-blue-700 transition-colors text-xs w-full text-center">
              Quản lý →
            </span>
          </Link>

          <Link to="/admin/projects"
            className="group bg-white rounded-2xl shadow-sm border border-gray-100 p-4 flex flex-col items-center gap-2 hover:shadow-md hover:border-purple-400/50 transition-all">
            <div className="text-4xl">🏗️</div>
            <div className="text-center">
              <div className="text-base font-bold text-gray-800 group-hover:text-purple-600 transition-colors">Công Trình</div>
              <div className="text-gray-400 text-xs mt-0.5">Video & ảnh công trình đã thi công</div>
              {stats.projects !== null && (
                <div className="mt-1 text-2xl font-bold text-purple-600">{stats.projects}</div>
              )}
            </div>
            <span className="mt-auto bg-purple-600 text-white font-bold px-4 py-1.5 rounded-lg group-hover:bg-purple-700 transition-colors text-xs w-full text-center">
              Quản lý →
            </span>
          </Link>

          <Link to="/admin/reels"
            className="group bg-white rounded-2xl shadow-sm border border-gray-100 p-4 flex flex-col items-center gap-2 hover:shadow-md hover:border-pink-400/50 transition-all">
            <div className="text-4xl">🎬</div>
            <div className="text-center">
              <div className="text-base font-bold text-gray-800 group-hover:text-pink-600 transition-colors">Reels</div>
              <div className="text-gray-400 text-xs mt-0.5">Reels Facebook trên trang chủ</div>
              {stats.reels !== null && (
                <div className="mt-1 text-2xl font-bold text-pink-600">{stats.reels}</div>
              )}
            </div>
            <span className="mt-auto bg-pink-600 text-white font-bold px-4 py-1.5 rounded-lg group-hover:bg-pink-700 transition-colors text-xs w-full text-center">
              Quản lý →
            </span>
          </Link>

          <Link to="/admin/articles"
            className="group bg-white rounded-2xl shadow-sm border border-gray-100 p-4 flex flex-col items-center gap-2 hover:shadow-md hover:border-teal-400/50 transition-all">
            <div className="text-4xl">📰</div>
            <div className="text-center">
              <div className="text-base font-bold text-gray-800 group-hover:text-teal-600 transition-colors">Tin Tức</div>
              <div className="text-gray-400 text-xs mt-0.5">Bài viết kiến thức HVAC & điện lạnh</div>
              {stats.articles !== null && (
                <div className="mt-1 text-2xl font-bold text-teal-600">{stats.articles}</div>
              )}
            </div>
            <span className="mt-auto bg-teal-600 text-white font-bold px-4 py-1.5 rounded-lg group-hover:bg-teal-700 transition-colors text-xs w-full text-center">
              Quản lý →
            </span>
          </Link>

          <Link to="/admin/sale-banner"
            className="group bg-white rounded-2xl shadow-sm border border-gray-100 p-4 flex flex-col items-center gap-2 hover:shadow-md hover:border-red-400/50 transition-all">
            <div className="text-4xl">🎉</div>
            <div className="text-center">
              <div className="text-base font-bold text-gray-800 group-hover:text-red-600 transition-colors">Banner Sale</div>
              <div className="text-gray-400 text-xs mt-0.5">Ảnh + tiêu đề đợt sale theo mùa</div>
            </div>
            <span className="mt-auto bg-red-600 text-white font-bold px-4 py-1.5 rounded-lg group-hover:bg-red-700 transition-colors text-xs w-full text-center">
              Quản lý →
            </span>
          </Link>

        </div>
      </div>
    </AdminLayout>
  )
}
