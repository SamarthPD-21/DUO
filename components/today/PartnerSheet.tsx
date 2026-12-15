'use client'

import { useEffect, useRef, useState } from 'react'
import type { Cheer, Day } from '@/lib/types'
import { api, ApiError, isAbort } from '@/lib/client/api'
import { Sheet } from '@/components/ui/Sheet'
import { HeartFloat, HeartPop } from '@/components/ui/Hearts'
import { useCalmMotion } from '@/lib/client/motion'

type Heart = { id: number; x: number; size: number; drift: number; delay: number }
function burst(now: number): Heart[] {
  return [
    { id: now, x: -8, size: 14, drift: 8, delay: 0 },
    { id: now + 1, x: 6, size: 12, drift: 14, delay: 0.03 },
    { id: now + 2, x: -2, size: 10, drift: 20, delay: 0.06 },
  ]
}

export function PartnerSheet({ day, open, focusMessage, onClose }: { day: Day; open: boolean; focusMessage?: boolean; onClose: () => void }) {
  const partner = day.members[day.me.partner.id]
  const { reduced } = useCalmMotion()
  const [cheers, setCheers] = useState<Cheer[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [sendHearts, setSendHearts] = useState<Heart[]>([])
  const [popped, setPopped] = useState<number[]>([])
  const [nextBefore, setNextBefore] = useState<number | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [failedSeen, setFailedSeen] = useState<number[]>([])
  const taRef = useRef<HTMLTextAreaElement>(null)
  const seenIds = useRef<Set<number>>(new Set())
  const initialSeen = useRef(false)

  useEffect(() => {
    if (!open) { const t = window.setTimeout(() => setLoaded(false), 0); return () => window.clearTimeout(t) }
    const ac = new AbortController()
    let cancelled = false
    ;(async () => {
      try {
        const page = await api.cheers(undefined, ac.signal)
        if (cancelled) return
        const incoming = page.items.filter((x) => x.fromUser !== day.me.id)
        const fresh = incoming.filter((x) => !seenIds.current.has(x.id))
        if (fresh.length > 0) {
          setPopped(fresh.map((x) => x.id))
          window.setTimeout(() => setPopped([]), 900)
        }
        initialSeen.current = true
        for (const c of page.items) seenIds.current.add(c.id)
        setCheers(page.items)
        setNextBefore(page.next)
        setLoaded(true)
        const unread = fresh.filter((x) => !x.seen)
        const failed: number[] = []
        for (const c of unread) {
          try { await api.markCheerSeen(c.id) } catch (err) { if (!isAbort(err)) failed.push(c.id) }
        }
        if (!cancelled) setFailedSeen(failed)
        if (focusMessage) window.setTimeout(() => taRef.current?.focus(), 60)
      } catch (err) {
        if (cancelled || isAbort(err)) return
        setError('Couldn’t load messages.')
      }
    })()
    return () => { cancelled = true; ac.abort() }
  }, [open, day.me.id, focusMessage])

  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (!message.trim() || busy) return
    setBusy(true); setError(null)
    try {
      const cheer = await api.sendCheer(message.trim())
      seenIds.current.add(cheer.id)
      setCheers((p) => [cheer, ...p]); setMessage('')
      if (!reduced) {
        const now = Date.now(); setSendHearts(burst(now))
        window.setTimeout(() => setSendHearts((h) => h.filter((x) => x.id < now || x.id > now + 2)), 1000)
      }
    } catch (err) {
      if (!isAbort(err)) setError(err instanceof ApiError ? 'Couldn’t send. Try again.' : 'Couldn’t send. Try again.')
    } finally { setBusy(false) }
  }

  async function retrySeen() {
    const ids = [...failedSeen]
    if (ids.length === 0) return
    const still: number[] = []
    for (const id of ids) {
      try { await api.markCheerSeen(id) } catch { still.push(id) }
    }
    setFailedSeen(still)
  }

  async function loadMore() {
    if (nextBefore == null || loadingMore) return
    setLoadingMore(true)
    try {
      const page = await api.cheers(nextBefore)
      const incoming = page.items.filter((c) => c.fromUser !== day.me.id && !seenIds.current.has(c.id))
      for (const c of page.items) seenIds.current.add(c.id)
      setCheers((prev) => [...prev, ...page.items.filter((c) => !prev.some((p) => p.id === c.id))])
      setNextBefore(page.next)
      const unread = incoming.filter((x) => !x.seen)
      if (unread.length > 0) {
        setPopped((prev) => [...prev, ...unread.map((x) => x.id)])
        window.setTimeout(() => setPopped([]), 900)
        const failed: number[] = []
        for (const c of unread) {
          try { await api.markCheerSeen(c.id) } catch (err) { if (!isAbort(err)) failed.push(c.id) }
        }
        if (failed.length > 0) setFailedSeen((prev) => Array.from(new Set([...prev, ...failed])))
      }
    } catch (err) {
      if (!isAbort(err)) setError('Couldn’t load more messages.')
    } finally { setLoadingMore(false) }
  }

  return (
    <Sheet open={open} title={`${day.me.partner.nickname} today`} onClose={onClose}>
      <div className="space-y-4">
        <div><p className="meta">Intention</p><p className="mt-1 text-[1rem] text-ink">{partner.mission || 'No intention set.'}</p></div>
        <div className="grid grid-cols-2 gap-3 text-[0.9375rem]">
          <p><span className="meta block">Tasks done</span>{partner.tasks.filter((t) => t.done).length}</p>
          <p><span className="meta block">Focus</span>{partner.focusMinutes} min</p>
          <p><span className="meta block">Practice</span>{partner.solved} of {partner.target}</p>
          <p><span className="meta block">Check-in</span>{partner.checkedIn ? 'Done' : 'Not yet'}</p>
        </div>
        <div>
          <p className="meta mb-1">Tasks</p>
          {partner.tasks.length === 0 ? <p className="text-[0.875rem] text-graphite">No tasks.</p> : (
            <ul>{partner.tasks.map((t) => <li key={t.id} className="py-1 text-[0.9375rem] text-ink"><span aria-hidden="true">{t.done ? '✓ ' : '○ '}</span>{t.title}</li>)}</ul>
          )}
        </div>
        <hr className="rule" />
        <form onSubmit={send} className="space-y-2">
          <label className="field-label" htmlFor="cheer-msg">Say hi</label>
          <textarea ref={taRef} id="cheer-msg" className="field min-h-[88px]" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={280} />
          <div className="flex items-center justify-between gap-3">
            <p className="meta">{message.length}/280</p>
            <span className="relative inline-flex">
              <button className="btn-primary" type="submit" disabled={busy || !message.trim()}>{busy ? 'Sending…' : 'Send'}</button>
              <HeartFloat hearts={sendHearts} />
            </span>
          </div>
        </form>
        {error ? <p role="alert" className="error-text">{error}</p> : null}
        {failedSeen.length > 0 ? <div className="flex items-center gap-2"><p className="meta">Some messages were not marked seen.</p><button type="button" className="btn-link" onClick={() => void retrySeen()}>Try again</button></div> : null}
        <div className="space-y-2">
          {!loaded ? <p className="meta">Loading…</p> : cheers.length === 0 ? <p className="meta">No messages yet.</p> : cheers.map((c) => (
            <div key={c.id} className="border-t border-rule pt-2">
              <p className="meta flex items-center gap-1">
                <span>{c.fromUser === day.me.id ? 'You' : day.me.partner.nickname}</span>
                {c.fromUser !== day.me.id ? <HeartPop show={popped.includes(c.id)} reduced={reduced} /> : null}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-[0.9375rem] text-ink">{c.message}</p>
            </div>
          ))}
          {nextBefore != null ? <button type="button" className="btn-link" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? 'Loading…' : 'Load more'}</button> : null}
        </div>
      </div>
    </Sheet>
  )
}
