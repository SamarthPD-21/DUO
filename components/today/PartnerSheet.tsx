'use client'
import { useEffect, useRef, useState } from 'react'
import type { Cheer, Day } from '@/lib/types'
import { api, ApiError } from '@/lib/client/api'
import { Sheet } from '@/components/ui/Sheet'

export function PartnerSheet({ day, open, focusMessage, onClose }: { day: Day; open: boolean; focusMessage?: boolean; onClose: () => void }) {
  const partner = day.members[day.me.partner.id]
  const [cheers, setCheers] = useState<Cheer[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const taRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    ;(async () => {
      try {
        const page = await api.cheers()
        if (cancelled) return
        setCheers(page.items); setLoaded(true)
        for (const c of page.items.filter(x => x.toUser === day.me.id && !x.seen)) {
          try { await api.markCheerSeen(c.id) } catch { /* retry on reopen */ }
        }
        if (focusMessage) window.setTimeout(() => taRef.current?.focus(), 50)
      } catch { if (!cancelled) setError('Couldn’t load messages.') }
    })()
    return () => { cancelled = true }
  }, [open, day.me.id, focusMessage])

  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (!message.trim() || busy) return
    setBusy(true); setError(null)
    try { const cheer = await api.sendCheer(message.trim()); setCheers(p => [cheer, ...p]); setMessage('') }
    catch (err) { setError(err instanceof ApiError ? 'Couldn’t send. Try again.' : 'Couldn’t send. Try again.') }
    finally { setBusy(false) }
  }

  return (
    <Sheet open={open} title={`${day.me.partner.nickname} today`} onClose={onClose}>
      <div className="space-y-4">
        <div><p className="meta">Intention</p><p className="mt-1 text-[1rem] text-ink">{partner.mission || 'No intention set.'}</p></div>
        <div className="grid grid-cols-2 gap-3 text-[0.9375rem]">
          <p><span className="meta block">Tasks done</span>{partner.tasks.filter(t => t.done).length}</p>
          <p><span className="meta block">Focus</span>{partner.focusMinutes} min</p>
          <p><span className="meta block">Practice</span>{partner.solved} of {partner.target}</p>
          <p><span className="meta block">Check-in</span>{partner.checkedIn ? 'Done' : 'Not yet'}</p>
        </div>
        <div>
          <p className="meta mb-1">Tasks</p>
          {partner.tasks.length === 0 ? <p className="text-[0.875rem] text-graphite">No tasks.</p> : (
            <ul>{partner.tasks.map(t => <li key={t.id} className="py-1 text-[0.9375rem] text-ink"><span aria-hidden="true">{t.done ? '✓ ' : '○ '}</span>{t.title}</li>)}</ul>
          )}
        </div>
        <hr className="rule" />
        <form onSubmit={send} className="space-y-2">
          <label className="field-label" htmlFor="cheer-msg">Say hi</label>
          <textarea ref={taRef} id="cheer-msg" className="field min-h-[88px]" value={message} onChange={e => setMessage(e.target.value)} maxLength={280} />
          <div className="flex items-center justify-between gap-3">
            <p className="meta">{message.length}/280</p>
            <button className="btn-primary" type="submit" disabled={busy || !message.trim()}>{busy ? 'Sending…' : 'Send'}</button>
          </div>
        </form>
        {error ? <p role="alert" className="error-text">{error}</p> : null}
        <div className="space-y-2">
          {!loaded ? <p className="meta">Loading…</p> : cheers.length === 0 ? <p className="meta">No messages yet.</p> : cheers.map(c => (
            <div key={c.id} className="border-t border-rule pt-2">
              <p className="meta">{c.fromUser === day.me.id ? 'You' : day.me.partner.nickname}</p>
              <p className="mt-1 whitespace-pre-wrap text-[0.9375rem] text-ink">{c.message}</p>
            </div>
          ))}
        </div>
      </div>
    </Sheet>
  )
}
