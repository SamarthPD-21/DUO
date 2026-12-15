import { requireUser } from '@/lib/server/auth'
import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/login/LoginForm'
import { LoginWordmark } from '@/components/login/LoginWordmark'
import { loginLockMinutes } from '@/lib/server/auth'

export const metadata = { title: 'Sign in' }

export default async function LoginPage() {
  let signedIn = false
  try {
    await requireUser()
    signedIn = true
  } catch {
    signedIn = false
  }
  if (signedIn) redirect('/')
  const minutes = loginLockMinutes()
  return (
    <main className="min-h-dvh bg-paper px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-[420px] pt-8 sm:pt-16">
        <LoginWordmark />
        <LoginForm lockMinutes={minutes} />
      </div>
    </main>
  )
}
