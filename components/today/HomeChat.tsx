'use client'

import { useEffect, useId, useRef, useState } from 'react'
import type { Me } from '@/lib/types'
import { isAbort } from '@/lib/client/api'
import { useDraftGuard } from '@/lib/client/live'
import { useCalmMotion } from '@/lib/client/motion'
import { SendHearts } from './CheerParts'
import { useCheerReceipts } from './useCheerReceipts'
import { useConversation } from './useConversation'

export function HomeChat({ me, unread, onClose }: {
  me: Me
  unread: number
  onClose: () => void
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState(false)
  const [sentSeq, setSentSeq] = useState(0)
  const thread = useConversation(open)
  const { reduced } = useCalmMotion()
  const follow = useRef(true)
  const { listRef, failed, retry } = useCheerReceipts({
    open: open && thread.loaded, meId: me.id, cheers: thread.cheers, onSeen: thread.markLocal,
  })
  useDraftGuard(Boolean(message.trim()))

  const newest = thread.cheers[0]?.id
  useEffect(() => {
    const list = listRef.current
    if (open && follow.current && list) list.scrollTop = list.scrollHeight
  }, [open, newest, listRef])

  const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: me.timeZone })

  async function send(event: React.FormEvent) {
    event.preventDefault()
    const text = message.trim()
    if (!text || sending) return
    setSending(true)
    setSendError(false)
    try {
      follow.current = true
      await thread.send(text)
      setMessage('')
      setSentSeq((value) => value + 1)
    } catch (error) {
      if (!isAbort(error)) setSendError(true)
    } finally {
      setSending(false)
    }
  }

  function toggle() {
    if (open) onClose()
    else follow.current = true
    setOpen(!open)
  }

  return (
    <section aria-labelledby={`${id}-heading`} className="raised mt-4 px-4">
      <div className="flex min-h-[56px] items-center justify-between gap-3">
        <h2 id={`${id}-heading`} className="font-semibold text-ink">
          <span aria-hidden="true" className="mr-2 text-rose">♥</span>
          Chat with {me.partner.nickname}
        </h2>
        <button
          type="button"
          className="btn-ghost shrink-0"
          aria-expanded={open}
          aria-controls={id}
          onClick={toggle}
        >
          {open ? 'Hide chat' : 'Open chat'}
          {!open && unread > 0 ? <span className="ml-2 text-pine">({unread})</span> : null}
        </button>
      </div>

      <div id={id} hidden={!open} className="space-y-3 border-t border-rule pb-4 pt-3">
        {thread.hasOlder ? (
          <button
            type="button"
            className="btn-link min-h-[44px]"
            disabled={thread.loadingMore}
            onClick={() => void thread.loadMore()}
          >
            {thread.loadingMore ? 'Loading…' : 'Load older messages'}
          </button>
        ) : null}
        <div
          ref={listRef}
          role="log"
          aria-label="Chat messages"
          tabIndex={0}
          className="max-h-[19rem] space-y-2 overflow-y-auto overscroll-contain px-1 py-1"
          onScroll={(event) => {
            const list = event.currentTarget
            follow.current = list.scrollHeight - list.scrollTop - list.clientHeight < 48
          }}
        >
          {thread.cheers.length === 0 ? (
            <p className="meta">{thread.loaded ? 'Say something to start the chat.' : 'Loading messages…'}</p>
          ) : thread.cheers.toReversed().map((item) => {
            const mine = item.fromUser === me.id
            const alignment = mine ? 'ml-auto' : ''
            const tint = item.fromUser === 'samu' ? 'tint-samu' : 'tint-sansu'
            return (
              <article
                key={item.id}
                data-cheer-id={item.id}
                className={`w-fit max-w-[88%] rounded-xl px-3 py-2 ${alignment} ${tint}`}
              >
                <p className="meta flex flex-wrap gap-x-2">
                  <span>{mine ? 'You' : me.partner.nickname}</span>
                  <time dateTime={new Date(item.createdAt).toISOString()}>{time.format(item.createdAt)}</time>
                  {mine && item.seen ? <span>Seen</span> : null}
                </p>
                <p className="mt-0.5 whitespace-pre-wrap break-words text-[0.9375rem] text-ink">{item.message}</p>
              </article>
            )
          })}
        </div>

        <form onSubmit={send} className="flex items-end gap-2">
          <label htmlFor={`${id}-message`} className="sr-only">Chat message</label>
          <textarea
            id={`${id}-message`}
            className="field min-h-[44px] min-w-0 flex-1 resize-y"
            rows={1}
            placeholder="Write a message…"
            value={message}
            maxLength={280}
            readOnly={sending}
            onChange={(event) => setMessage(event.target.value)}
          />
          <span className="relative">
            <button type="submit" className="btn-primary" disabled={sending || !message.trim()}>
              {sending ? 'Sending…' : 'Send'}
            </button>
            <SendHearts seq={sentSeq} reduced={reduced} />
          </span>
        </form>
        {sendError ? <p role="alert" className="error-text">Couldn’t send. Your message is still here.</p> : null}
        {thread.loadError ? (
          <p role="alert" className="error-text">
            {thread.loadError} <button type="button" className="btn-link" onClick={thread.retryLoad}>Try again</button>
          </p>
        ) : null}
        {failed.length > 0 ? (
          <button type="button" className="btn-link" onClick={retry}>Retry marking messages seen</button>
        ) : null}
      </div>
    </section>
  )
}
