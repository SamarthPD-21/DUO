export const TZ = 'Asia/Kolkata'

const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
const longFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' })

export function todayIso(now = Date.now()): string {
  return dayFmt.format(new Date(now))
}

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return dt.toISOString().slice(0, 10)
}

export function formatLongDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return longFmt.format(new Date(Date.UTC(y, m - 1, d, 12, 0, 0)))
}

export function weekdayIndex(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return day === 0 ? 7 : day
}

export function mondayOf(iso: string): string {
  return addDays(iso, 1 - weekdayIndex(iso))
}

export function formatTime(iso: string): string {
  return iso
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds))
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

export function minutesUntil(now: number, date: string, time: string, timeZone: string): number {
  // Approximate using local Date parsing in TZ by formatting now; simpler: compute target as UTC-less.
  // Server provides now; for display we compute via Date in browser locale-agnostic way.
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(now))
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? '00'
  const nowDate = `${get('year')}-${get('month')}-${get('day')}`
  const nowMin = Number(get('hour')) * 60 + Number(get('minute'))
  const [th, tm] = time.split(':').map(Number)
  const dayDiff = Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(nowDate + 'T00:00:00Z')) / 86400000)
  return dayDiff * 1440 + (th * 60 + tm) - nowMin
}

export function nowTimeInZone(now: number, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(now))
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? '00'
  return `${get('hour')}:${get('minute')}`
}

export function relativeDayLabel(date: string, today: string): string {
  if (date === today) return 'Today'
  if (date === addDays(today, -1)) return 'Yesterday'
  if (date === addDays(today, 1)) return 'Tomorrow'
  return formatLongDate(date)
}
