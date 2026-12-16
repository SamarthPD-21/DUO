'use client'

import { useEffect, useId, useRef, useState } from 'react'
import type { Me } from '@/lib/types'
import { isAbort } from '@/lib/client/api'
import { useDraftGuard } from '@/lib/client/live'
import { useCalmMotion } from '@/lib/client/motion'
import { Sheet } from '@/components/ui/Sheet'
import { MailHeart, SendHearts, Suggestions } from './CheerParts'
import { useCheerReceipts } from './useCheerReceipts'
import { useConversation } from './useConversation'

export function HomeChat({ me, open, onClose }: {
  me: Me
  open: boolean
  onClose: () => void
}) {
  const id = useId()
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState(false)
  const [sentSeq, setSentSeq] = useState(0)
  const thread = useConversation(open)
  const { reduced } = useCalmMotion()
  const follow = useRef(true)
  const scrollTop = useRef(0)
  const wasOpen = useRef(false)
  const composer = useRef<HTMLTextAreaElement>(null)
  const [sent, setSent] = useState(false)
  const { listRef, popped, failed, retry } = useCheerReceipts({
    open: open && thread.loaded, meId: me.id, cheers: thread.cheers, onSeen: thread.markLocal,
  })
  useDraftGuard(Boolean(message.trim()))

  const newest = thread.cheers[0]?.id
  useEffect(() => {
    const list = listRef.current
    if (open && list) {
      if (follow.current) list.scrollTop = list.scrollHeight
      else if (!wasOpen.current) list.scrollTop = scrollTop.current
    }
    wasOpen.current = open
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
      setSent(true)
      setSentSeq((value) => value + 1)
    } catch (error) {
      if (!isAbort(error)) setSendError(true)
    } finally {
      setSending(false)
    }
  }

  const partnerMark = me.partner.id === 'samu' ? 'rounded-md bg-pine' : 'rounded-full bg-clay'

  return (
    <Sheet
      open={open}
      title={`Chat with ${me.partner.nickname}`}
      titleIcon={<span aria-hidden="true" className={`size-3 ${partnerMark}`} />}
      onClose={onClose}
      busy={sending}
      variant="drawer"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3 pb-[env(safe-area-inset-bottom)]">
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
          className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-1 py-1"
          onScroll={(event) => {
            const list = event.currentTarget
            scrollTop.current = list.scrollTop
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
                  {!mine && popped.includes(item.id) ? <MailHeart id={item.id} reduced={reduced} /> : null}
                  <time dateTime={new Date(item.createdAt).toISOString()}>{time.format(item.createdAt)}</time>
                  {mine && item.seen ? <span>Seen</span> : null}
                </p>
                <p className="mt-0.5 whitespace-pre-wrap break-words text-[0.9375rem] text-ink">{item.message}</p>
              </article>
            )
          })}
        </div>

        {!message.trim() ? (
          <Suggestions onPick={(text) => {
            setMessage(text)
            setSent(false)
            composer.current?.focus()
          }} />
        ) : null}
        <form onSubmit={send} className="flex items-end gap-2">
          <label htmlFor={`${id}-message`} className="sr-only">Chat message</label>
          <textarea
            ref={composer}
            id={`${id}-message`}
            className="field min-h-[44px] min-w-0 flex-1 resize-y"
            rows={1}
            placeholder="Write a message…"
            value={message}
            maxLength={280}
            readOnly={sending}
            onChange={(event) => {
              setMessage(event.target.value)
              setSent(false)
            }}
          />
          <span className="relative">
            <button type="submit" className="btn-primary" disabled={sending || !message.trim()}>
              {sending ? 'Sending…' : 'Send'}
            </button>
            <SendHearts seq={sentSeq} reduced={reduced} />
          </span>
        </form>
        {sent ? <p role="status" className="meta text-pine">Sent.</p> : null}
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
    </Sheet>
  )
}
