import { redirect } from 'next/navigation'
import { isIsoDate, todayIso } from '@/lib/client/dates'
import { requireMe } from '@/lib/server/auth'
import { getDay } from '@/lib/server/repos/stats'
import { TodayPage } from '@/components/today/TodayPage'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function Page({ searchParams }: Props) {
  const sp = await searchParams
  const raw = typeof sp.date === 'string' ? sp.date : undefined
  if (raw && !isIsoDate(raw)) redirect('/')
  const me = await requireMe()
  const now = new Date().getTime()
  const date = raw ?? todayIso(now, me.timeZone)
  if (raw && raw === me.today) redirect('/')
  const day = getDay(me.id, date)
  return <TodayPage key={date} initialDay={day} />
}
