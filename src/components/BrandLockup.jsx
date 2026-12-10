import { Link } from 'react-router-dom'
import { cloudinaryOptimized } from '../lib/cloudinary'
// Logo trên Cloudinary (cache 30 ngày) — cùng file với public/logo.png và src/assets/logo.png
const logo = 'https://res.cloudinary.com/dflar7nvn/image/upload/v1796114220/qmg/products/cblohh9dbhyizmbd0u1b.png'

/**
 * Logo khách hàng + dòng phụ (dùng Navbar / Footer).
 */
export default function BrandLockup({ footer = false, compact = false }) {
  return (
    <Link to="/" className="flex items-center gap-3 shrink-0 min-w-0 mr-3">
      <img
        src={cloudinaryOptimized(logo, 400)}
        alt="Quang Minh Group HVAC"
        className="h-10 sm:h-11 w-auto max-w-[150px] sm:max-w-[180px] object-contain object-left"
        width={180}
        height={44}
        decoding="async"
        loading="eager"
      />
      <div className={`leading-tight min-w-0 ${compact ? 'hidden xl:block' : 'hidden sm:block'}`}>
        <div className={`font-bold text-sm ${footer ? 'text-white' : 'text-gray-900'}`}>
          Quang Minh Group HVAC
        </div>
        <div className="text-[11px] text-primary font-medium tracking-wide">
          Giải Pháp Điện Lạnh Toàn Diện
        </div>
      </div>
    </Link>
  )
}
