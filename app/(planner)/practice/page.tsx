import { redirect } from 'next/navigation'
import { isIsoDate } from '@/lib/client/dates'
import { requireMe } from '@/lib/server/auth'
import { getPractice } from '@/lib/server/repos/stats'
import { PracticePage } from '@/components/practice/PracticePage'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function Page({ searchParams }: Props) {
  const sp = await searchParams
  const raw = typeof sp.date === 'string' ? sp.date : undefined
  if (raw && !isIsoDate(raw)) redirect('/practice')
  const me = await requireMe()
  const date = raw ?? me.today
  const data = getPractice(me.id, date)
  return <PracticePage key={date} initial={data} explicitDate={Boolean(raw)} />
}
