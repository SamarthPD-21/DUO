import { useEffect, useState } from 'react'

/** Current time, re-read every `ms` (null pauses). */
export function useNow(ms: number | null) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (ms === null) return
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}
