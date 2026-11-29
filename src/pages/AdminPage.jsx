import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { API, AdminLogin, adminHeaders } from '../components/AdminShared'

/* ── Dashboard ── */
export default function AdminPage() {
  const [authed, setAuthed] = useState(sessionStorage.getItem('qmg_admin') === '1')
  const [stats,  setStats]  = useState({ products: null, categories: null, subcategories: null, ordersNew: null })

  useEffect(() => {
    if (!authed) return
    Promise.all([
      fetch(`${API}/api/products`, { headers: adminHeaders() }).then(r => r.json()).catch(() => []),
      fetch(`${API}/api/categories`, { headers: adminHeaders() }).then(r => r.json()).catch(() => []),
      fetch(`${API}/api/subcategories`, { headers: adminHeaders() }).then(r => r.json()).catch(() => []),
      fetch(`${API}/api/orders?status=new`, { headers: adminHeaders() }).then(r => r.json()).catch(() => []),
    ]).then(([p, c, s, o]) => setStats({ products: Array.isArray(p) ? p.length : p.total ?? 0, categories: c.length, subcategories: s.length, ordersNew: Array.isArray(o) ? o.length : 0 }))
  }, [authed])

  function handleAuth() { sessionStorage.setItem('qmg_admin', '1'); setAuthed(true) }

  if (!authed) return <AdminLogin onAuth={handleAuth} />

  return (
    <div className="min-h-screen bg-gray-50 mt-32">

      <div className="max-w-2xl mx-auto p-8 mt-12">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">

          <Link to="/admin/products"
            className="group bg-white rounded-2xl shadow-sm border border-gray-100 p-8 flex flex-col items-center gap-4 hover:shadow-md hover:border-primary/40 transition-all">
            <div className="text-6xl">📦</div>
            <div className="text-center">
              <div className="text-xl font-bold text-gray-800 group-hover:text-primary transition-colors">Sản Phẩm</div>
              <div className="text-gray-400 text-sm mt-1">Thêm, sửa, xóa sản phẩm</div>
              {stats.products !== null && (
                <div className="mt-3 text-3xl font-bold text-primary">{stats.products}</div>
              )}
            </div>
            <span className="mt-auto bg-primary text-white font-bold px-6 py-2 rounded-lg group-hover:bg-primary-dark transition-colors text-sm w-full text-center">
              Quản lý →
            </span>
          </Link>

          <Link to="/admin/categories"
            className="group bg-white rounded-2xl shadow-sm border border-gray-100 p-8 flex flex-col items-center gap-4 hover:shadow-md hover:border-amber-400/50 transition-all">
            <div className="text-6xl">📂</div>
            <div className="text-center">
              <div className="text-xl font-bold text-gray-800 group-hover:text-amber-600 transition-colors">Danh Mục</div>
              <div className="text-gray-400 text-sm mt-1">Thêm, sửa, xóa danh mục</div>
              {stats.categories !== null && (
                <div className="mt-3 text-3xl font-bold text-amber-500">{stats.categories}</div>
              )}
            </div>
            <span className="mt-auto bg-amber-600 text-white font-bold px-6 py-2 rounded-lg group-hover:bg-amber-700 transition-colors text-sm w-full text-center">
              Quản lý →
            </span>
          </Link>

          <Link to="/admin/categories"
            className="group bg-white rounded-2xl shadow-sm border border-gray-100 p-8 flex flex-col items-center gap-4 hover:shadow-md hover:border-green-400/50 transition-all">
            <div className="text-6xl">🏷️</div>
            <div className="text-center">
              <div className="text-xl font-bold text-gray-800 group-hover:text-green-600 transition-colors">Thương Hiệu</div>
              <div className="text-gray-400 text-sm mt-1">Daikin, LG, Samsung...</div>
              {stats.subcategories !== null && (
                <div className="mt-3 text-3xl font-bold text-green-600">{stats.subcategories}</div>
              )}
            </div>
            <span className="mt-auto bg-green-600 text-white font-bold px-6 py-2 rounded-lg group-hover:bg-green-700 transition-colors text-sm w-full text-center">
              Quản lý →
            </span>
          </Link>

          <Link to="/admin/orders"
            className="group bg-white rounded-2xl shadow-sm border border-gray-100 p-8 flex flex-col items-center gap-4 hover:shadow-md hover:border-blue-400/50 transition-all">
            <div className="text-6xl">📋</div>
            <div className="text-center">
              <div className="text-xl font-bold text-gray-800 group-hover:text-blue-600 transition-colors">Đơn Hàng</div>
              <div className="text-gray-400 text-sm mt-1">Đơn hàng mới cần xử lý</div>
              {stats.ordersNew !== null && (
                <div className="mt-3 text-3xl font-bold text-blue-600">{stats.ordersNew}</div>
              )}
            </div>
            <span className="mt-auto bg-blue-600 text-white font-bold px-6 py-2 rounded-lg group-hover:bg-blue-700 transition-colors text-sm w-full text-center">
              Quản lý →
            </span>
          </Link>

        </div>
      </div>
    </div>
  )
}
