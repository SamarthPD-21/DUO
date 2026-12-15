'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Cheer, Day } from '@/lib/types'
import { api, isAbort } from '@/lib/client/api'
import { formatLongDate } from '@/lib/client/dates'
import { useCalmMotion } from '@/lib/client/motion'
import { useDraftGuard } from '@/lib/client/live'
import { Sheet } from '@/components/ui/Sheet'
import { useCheerReceipts } from './useCheerReceipts'
import { MailHeart, SendHearts, Suggestions } from './CheerParts'

function PartnerSummary({ day }: { day: Day }) {
  const partner = day.members[day.me.partner.id]
  return (
    <>
      <div>
        <p className="meta">Intention</p>
        <p className="mt-1 text-[1rem] text-ink">{partner.mission || 'No intention set.'}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 text-[0.9375rem]">
        <p><span className="meta block">Tasks done</span>{partner.tasks.filter((t) => t.done).length}</p>
        <p><span className="meta block">Focus</span>{partner.focusMinutes} min</p>
        <p><span className="meta block">Practice</span>{partner.solved} of {partner.target}</p>
        <p><span className="meta block">Check-in</span>{partner.checkedIn ? 'Done' : 'Not yet'}</p>
      </div>
      <div>
        <p className="meta mb-1">Tasks</p>
        {partner.tasks.length === 0 ? (
          <p className="text-[0.875rem] text-graphite">No tasks.</p>
        ) : (
          <ul>
            {partner.tasks.map((t) => (
              <li key={t.id} className="py-1 text-[0.9375rem] text-ink">
                <span aria-hidden="true">{t.done ? '✓ ' : '○ '}</span>
                <span className="sr-only">{t.done ? 'Done: ' : 'Open: '}</span>
                {t.title}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

export function PartnerSheet({ day, open, focusMessage, onClose }: {
  day: Day
  open: boolean
  focusMessage?: boolean
  onClose: () => void
}) {
  const meId = day.me.id
  const nickname = day.me.partner.nickname
  const { reduced } = useCalmMotion()
  const [sentSeq, setSentSeq] = useState(0)
  const [sent, setSent] = useState(false)
  const [cheers, setCheers] = useState<Cheer[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [nextBefore, setNextBefore] = useState<number | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const taRef = useRef<HTMLTextAreaElement>(null)
  useDraftGuard(open && message.trim().length > 0)

  const markLocal = useCallback((id: number) => {
    setCheers((prev) => prev.map((c) => (c.id === id ? { ...c, seen: true } : c)))
  }, [])
  const { listRef, popped, failed, retry } = useCheerReceipts({ open: open && loaded, meId, cheers, onSeen: markLocal })

  useEffect(() => {
    if (!open) {
      const t = window.setTimeout(() => setLoaded(false), 0)
      return () => window.clearTimeout(t)
    }
    const ac = new AbortController()
    let focusTimer = 0
    ;(async () => {
      try {
        const page = await api.cheers(undefined, ac.signal)
        setCheers(page.items)
        setNextBefore(page.next)
        setError(null)
        setLoaded(true)
        if (focusMessage) focusTimer = window.setTimeout(() => taRef.current?.focus(), 60)
      } catch (err) {
        if (!isAbort(err)) setError('Couldn’t load messages.')
      }
    })()
    return () => {
      ac.abort()
      window.clearTimeout(focusTimer)
    }
  }, [open, focusMessage])

  async function send(e: React.FormEvent) {
    e.preventDefault()
    const text = message.trim()
    if (!text || busy) return
    setBusy(true)
    setError(null)
    setSent(false)
    try {
      const cheer = await api.sendCheer(text)
      setCheers((p) => [cheer, ...p])
      setMessage('')
      setSent(true)
      setSentSeq((n) => n + 1)
    } catch (err) {
      // The typed text stays in the field so trying again needs no retyping.
      if (!isAbort(err)) setError('Couldn’t send. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function loadMore() {
    if (nextBefore == null || loadingMore) return
    setLoadingMore(true)
    try {
      const page = await api.cheers(nextBefore)
      setCheers((prev) => [...prev, ...page.items.filter((c) => !prev.some((p) => p.id === c.id))])
      setNextBefore(page.next)
    } catch (err) {
      if (!isAbort(err)) setError('Couldn’t load more messages.')
    } finally {
      setLoadingMore(false)
    }
  }

  const title = day.date === day.me.today ? `${nickname} today` : `${nickname} · ${formatLongDate(day.date)}`

  return (
    <Sheet open={open} title={title} onClose={onClose} busy={busy}>
      <div className="space-y-4">
        <PartnerSummary day={day} />
        <hr className="rule" />
        <form onSubmit={send} className="space-y-2">
          <label className="field-label" htmlFor="cheer-msg">Say hi</label>
          <textarea
            ref={taRef}
            id="cheer-msg"
            className="field min-h-[88px]"
            value={message}
            onChange={(e) => {
              setMessage(e.target.value)
              setSent(false)
            }}
            maxLength={280}
          />
          {message.trim() === '' ? (
            <Suggestions
              onPick={(text) => {
                setMessage(text)
                setSent(false)
                taRef.current?.focus()
              }}
            />
          ) : null}
          <div className="sheet-actions items-center justify-between">
            <p className="meta">{message.length}/280</p>
            <span className="relative inline-flex">
              <button className="btn-primary" type="submit" disabled={busy || !message.trim()}>
                {busy ? 'Sending…' : 'Send'}
              </button>
              <SendHearts seq={sentSeq} reduced={reduced} />
            </span>
          </div>
          <p role="status" className="meta text-pine">{sent ? 'Sent.' : ''}</p>
        </form>
        {error ? <p role="alert" className="error-text">{error}</p> : null}
        {failed.length > 0 ? (
          <div className="flex items-center gap-2">
            <p className="meta">Some messages were not marked seen.</p>
            <button type="button" className="btn-link" onClick={retry}>Try again</button>
          </div>
        ) : null}
        <div ref={listRef} className="space-y-2">
          {!loaded ? (
            <p className="meta">Loading…</p>
          ) : cheers.length === 0 ? (
            <p className="meta">No messages yet.</p>
          ) : (
            cheers.map((c) => (
              <div key={c.id} data-cheer-id={c.id} className="border-t border-rule pt-2">
                <p className="meta flex items-center gap-1">
                  <span>{c.fromUser === meId ? 'You' : nickname}</span>
                  {c.fromUser !== meId && popped.includes(c.id) ? <MailHeart id={c.id} reduced={reduced} /> : null}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-[0.9375rem] text-ink">{c.message}</p>
              </div>
            ))
          )}
          {nextBefore != null ? (
            <button type="button" className="btn-link" disabled={loadingMore} onClick={() => void loadMore()}>
              {loadingMore ? 'Loading…' : 'Load more'}
            </button>
          ) : null}
        </div>
      </div>
    </Sheet>
  )
}
