import { redirect } from 'next/navigation'
import { isIsoDate, mondayOf } from '@/lib/client/dates'
import { requireMe } from '@/lib/server/auth'
import { getWeek } from '@/lib/server/repos/stats'
import { WeekPage } from '@/components/week/WeekPage'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function Page({ searchParams }: Props) {
  const sp = await searchParams
  const raw = typeof sp.date === 'string' ? sp.date : undefined
  if (raw && !isIsoDate(raw)) redirect('/week')
  const me = await requireMe()
  const date = raw ?? me.today
  const from = mondayOf(date)
  const data = getWeek(me.id, from)
  return (
    <WeekPage
      key={`${date}-${data.days[0]?.date ?? ''}`}
      initial={data}
      selectedDate={date}
      explicitDate={Boolean(raw)}
    />
  )
}
