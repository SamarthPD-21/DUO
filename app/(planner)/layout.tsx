import { redirect } from 'next/navigation'
import { requireMe } from '@/lib/server/auth'
import { AppShell } from '@/components/shell/AppShell'

export default async function PlannerLayout({ children }: { children: React.ReactNode }) {
  let me
  try { me = await requireMe() } catch { redirect('/login') }
  return <AppShell me={me}>{children}</AppShell>
}
