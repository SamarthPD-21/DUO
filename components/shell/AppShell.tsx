'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import type { Me } from '@/lib/types'
import { cn } from '@/lib/client/theme'
import { AccountSheet } from './AccountSheet'

const NAV = [
  { href: '/', label: 'Today', match: (p: string) => p === '/' },
  { href: '/practice', label: 'Practice', match: (p: string) => p.startsWith('/practice') },
  { href: '/week', label: 'Week', match: (p: string) => p.startsWith('/week') },
] as const

function Mark() {
  return (
    <svg aria-hidden="true" width="28" height="8" viewBox="0 0 28 8" className="mt-1 block">
      <line x1="0" y1="1.5" x2="18" y2="1.5" stroke="#232C28" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="0" y1="6.5" x2="26" y2="6.5" stroke="#963F30" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

export function AppShell({ me, children }: { me: Me; children: React.ReactNode }) {
  const pathname = usePathname()
  const [accountOpen, setAccountOpen] = useState(false)
  const [prevPath, setPrevPath] = useState(pathname)
  if (prevPath !== pathname) { setPrevPath(pathname); if (accountOpen) setAccountOpen(false) }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[160px_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[6px] focus:bg-paper focus:px-3 focus:py-2 focus:text-pine">Skip to content</a>

      <aside className="hidden border-r border-rule px-4 py-6 lg:flex lg:flex-col">
        <Link href="/" className="no-underline">
          <span className="block text-[1.25rem] leading-[1.625rem] font-semibold tracking-tight text-ink">DUO</span>
          <Mark />
        </Link>
        <nav aria-label="Main" className="mt-8 flex flex-col gap-1">
          {NAV.map(item => {
            const active = item.match(pathname)
            return (
              <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined}
                className={cn('flex min-h-[44px] items-center border-l-2 px-3 text-[1rem] font-semibold no-underline',
                  active ? 'border-pine text-pine' : 'border-transparent text-graphite hover:text-ink')}>
                {item.label}
              </Link>
            )
          })}
        </nav>
        <button type="button" className="mt-auto flex min-h-[44px] items-center px-3 text-left text-[1rem] text-ink underline underline-offset-2" onClick={() => setAccountOpen(true)}>
          {me.nickname}
        </button>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-rule bg-paper/95 backdrop-blur-[2px]">
          <div className="mx-auto flex h-14 max-w-[680px] items-center justify-between gap-4 px-4 sm:px-6 lg:max-w-[920px]">
            <Link href="/" className="no-underline lg:invisible" aria-label="DUO home">
              <span className="block text-[1.25rem] leading-[1.625rem] font-semibold tracking-tight text-ink">DUO</span>
              <Mark />
            </Link>
            <button type="button" className="min-h-[44px] min-w-[44px] px-2 text-[1rem] font-semibold text-ink underline underline-offset-2"
              aria-label={`Account, ${me.nickname}`} onClick={() => setAccountOpen(true)}>
              {me.nickname}
            </button>
          </div>
        </header>

        <main id="main" className="mx-auto w-full max-w-[680px] px-4 pb-[calc(var(--nav-h)+var(--safe-bottom)+2rem)] pt-6 sm:px-6 lg:max-w-[920px] lg:pb-10">
          {children}
        </main>

        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-paper pb-[var(--safe-bottom)] lg:hidden">
          <div className="mx-auto grid h-[var(--nav-h)] max-w-[680px] grid-cols-3">
            {NAV.map(item => {
              const active = item.match(pathname)
              return (
                <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined}
                  className={cn('flex min-h-[44px] items-center justify-center border-t-2 text-[1rem] font-semibold no-underline',
                    active ? 'border-pine text-pine' : 'border-transparent text-graphite')}>
                  {item.label}
                </Link>
              )
            })}
          </div>
        </nav>
      </div>

      <AccountSheet me={me} open={accountOpen} onClose={() => setAccountOpen(false)} />
    </div>
  )
}
