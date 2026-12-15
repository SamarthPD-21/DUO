import { requireUser } from '@/lib/server/auth'
import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/login/LoginForm'
import { loginLockMinutes } from '@/lib/server/auth'

export const metadata = { title: 'Sign in' }

export default async function LoginPage() {
  // proxy redirects signed-in users, but keep a guard here too.
  try {
    await requireUser()
    redirect('/')
  } catch {
    // not signed in
  }
  const minutes = loginLockMinutes()
  return (
    <main className="min-h-dvh bg-paper px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-[420px] pt-8 sm:pt-16">
        <div className="mb-8">
          <p className="text-[1.75rem] leading-[2.125rem] font-semibold tracking-tight text-ink">DUO</p>
          <svg aria-hidden="true" width="72" height="10" viewBox="0 0 72 10" className="mt-2 block">
            <line x1="0" y1="2" x2="44" y2="2" stroke="#232C28" strokeWidth="2" strokeLinecap="round" />
            <line x1="0" y1="8" x2="62" y2="8" stroke="#963F30" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <p className="mt-6 text-[1.0625rem] leading-6 text-graphite">Your password opens your planner</p>
        </div>
        <LoginForm lockMinutes={minutes} />
      </div>
    </main>
  )
}
