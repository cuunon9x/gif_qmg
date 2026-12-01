import { useState, useEffect } from 'react'

// Module-level counter: several admin requests can overlap (the dashboard
// loads 7 lists at once); the overlay stays until the last one finishes.
const listeners = new Set()
let state = { count: 0, message: '' }

function emit() {
  listeners.forEach((fn) => fn({ ...state }))
}

export function showGlobalLoading(message) {
  state = { count: state.count + 1, message: message || 'Đang tải...' }
  emit()
}

export function hideGlobalLoading() {
  state = { count: Math.max(0, state.count - 1), message: state.count > 1 ? state.message : '' }
  emit()
}

// Full-screen loading overlay for the whole site, driven by adminFetch:
// every admin read/write/edit shows it while the request is in flight.
export default function GlobalLoading() {
  const [s, setS] = useState(state)
  useEffect(() => {
    listeners.add(setS)
    return () => { listeners.delete(setS) }
  }, [])
  if (s.count === 0) return null
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40" role="status" aria-live="polite">
      <div className="bg-white rounded-2xl shadow-xl px-6 py-5 flex items-center gap-4">
        <div className="w-8 h-8 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
        <div>
          <div className="font-bold text-gray-800 text-sm">{s.message || 'Đang tải...'}</div>
          <div className="text-xs text-gray-400 mt-0.5">Vui lòng chờ trong giây lát</div>
        </div>
      </div>
    </div>
  )
}
