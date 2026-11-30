import { useEffect, useState } from 'react'

// The sale ends Sunday 23:59 local time and rolls to the next week
// automatically, so the countdown is always live without admin config.
function endOfWeek() {
  const now = new Date()
  const end = new Date(now)
  end.setDate(now.getDate() + ((7 - now.getDay()) % 7))
  end.setHours(23, 59, 59, 999)
  return end
}

function remainingParts(target) {
  const diff = Math.max(0, target.getTime() - Date.now())
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor(diff / 3600000) % 24,
    mins: Math.floor(diff / 60000) % 60,
    secs: Math.floor(diff / 1000) % 60,
  }
}

export const pad2 = (n) => String(n).padStart(2, '0')

// Countdown digits depend on the clock, so they render only after mount
// (otherwise the server value and the client value differ on hydration).
export function useWeekCountdown() {
  const [target, setTarget] = useState(endOfWeek)
  const [left, setLeft] = useState(() => remainingParts(endOfWeek()))
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    const t = setInterval(() => {
      const next = endOfWeek()
      if (next.getTime() !== target.getTime()) setTarget(next)
      setLeft(remainingParts(next))
    }, 1000)
    return () => clearInterval(t)
  }, [target])

  return { ...left, mounted }
}
