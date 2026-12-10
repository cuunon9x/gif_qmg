import { useWeekCountdown, pad2 } from '../hooks/useWeekCountdown'
import UiIcon from './UiIcon'

// Flash-sale strip in the style of Dien May Xanh: gradient bar with the
// countdown to Sunday 23:59 and the remaining quota pill. Shown only when
// the selected variant/product is on sale.
export default function FlashSaleStrip({ remaining, total }) {
  const { days, hours, mins, secs, mounted } = useWeekCountdown()
  const units = [
    { value: days, label: 'Ngày' },
    { value: hours, label: 'Giờ' },
    { value: mins, label: 'Phút' },
    { value: secs, label: 'Giây' },
  ]

  return (
    <div className="mb-4 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 px-3 py-2.5 text-white flex items-center gap-3 flex-wrap">
      <span className="font-extrabold text-sm tracking-wide whitespace-nowrap"><UiIcon name="zap" className="mr-1 h-4 w-4" />Flash sale</span>
      <div className="flex items-center gap-1" aria-label="Thời gian còn lại của đợt khuyến mãi">
        {units.map((u) => (
          <span key={u.label} className="flex items-center gap-1">
            <span className="bg-white text-gray-900 rounded-md px-1.5 py-0.5 text-sm font-extrabold tabular-nums min-w-[30px] text-center">
              {mounted ? pad2(u.value) : '--'}
            </span>
            <span className="text-[10px] text-white/85">{u.label}</span>
          </span>
        ))}
      </div>
      {total > 0 && (
        <span className="ml-auto bg-amber-100 text-amber-800 text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap">
          <UiIcon name="flame" className="mr-0.5 h-3.5 w-3.5" />Còn {remaining}/{total} suất
        </span>
      )}
    </div>
  )
}
