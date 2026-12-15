'use client'

type Entry = {
  token: number
  pushed: boolean
  closedByPop: boolean
  close: () => void
  returnFocus: HTMLElement | null
}

let seq = 0
let pendingBack = 0
let scrollLockCount = 0
let savedOverflow = ''
let savedScroll = { x: 0, y: 0 }
let listenerAttached = false
let drainTimer: number | null = null

const stack: Entry[] = []
const pushedTokens = new Set<number>()
const pushQueue: Array<() => void> = []

function stateToken(): number | undefined {
  if (typeof window === 'undefined') return undefined
  const st: unknown = window.history.state
  if (st && typeof st === 'object' && 'duoSheet' in st) {
    const val = (st as { duoSheet?: unknown }).duoSheet
    return typeof val === 'number' ? val : undefined
  }
  return undefined
}

function drainPushQueue() {
  if (drainTimer !== null) {
    window.clearTimeout(drainTimer)
    drainTimer = null
  }
  while (pushQueue.length > 0 && pendingBack === 0) {
    const fn = pushQueue.shift()
    fn?.()
  }
}

function onPopState() {
  if (pendingBack > 0) {
    pendingBack -= 1
    if (pendingBack === 0) drainPushQueue()
    return
  }
  const top = stack[stack.length - 1]
  if (!top || !top.pushed) return
  if (stateToken() !== top.token) {
    stack.pop()
    pushedTokens.delete(top.token)
    top.closedByPop = true
    top.close()
  }
}

function ensureListener() {
  if (listenerAttached || typeof window === 'undefined') return
  window.addEventListener('popstate', onPopState)
  listenerAttached = true
}

function pushEntryHistory(entry: Entry) {
  if (typeof window === 'undefined') return
  const base = window.history.state && typeof window.history.state === 'object' ? window.history.state : {}
  window.history.pushState({ ...base, duoSheet: entry.token }, '')
  entry.pushed = true
  pushedTokens.add(entry.token)
}

export function registerDialogSession(onClose: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  ensureListener()

  const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
  if (scrollLockCount === 0) {
    savedScroll = { x: window.scrollX, y: window.scrollY }
    savedOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
  }
  scrollLockCount += 1

  const entry: Entry = {
    token: ++seq,
    pushed: false,
    closedByPop: false,
    close: onClose,
    returnFocus,
  }
  stack.push(entry)

  let cleaned = false
  const schedulePush = () => {
    if (!cleaned) pushEntryHistory(entry)
  }

  if (pendingBack === 0) {
    schedulePush()
  } else {
    pushQueue.push(schedulePush)
    if (drainTimer === null) {
      drainTimer = window.setTimeout(() => {
        pendingBack = 0
        drainPushQueue()
      }, 100)
    }
  }

  return () => {
    if (cleaned) return
    cleaned = true

    const idx = stack.indexOf(entry)
    if (idx !== -1) stack.splice(idx, 1)

    const qIdx = pushQueue.indexOf(schedulePush)
    if (qIdx !== -1) pushQueue.splice(qIdx, 1)

    if (!entry.closedByPop && entry.pushed) {
      const cur = stateToken()
      pushedTokens.delete(entry.token)
      if (cur !== undefined && (cur === entry.token || pushedTokens.has(cur))) {
        pendingBack += 1
        window.history.back()
      }
    } else {
      pushedTokens.delete(entry.token)
    }

    scrollLockCount = Math.max(0, scrollLockCount - 1)
    if (scrollLockCount === 0) {
      document.documentElement.style.overflow = savedOverflow
      window.scrollTo(savedScroll.x, savedScroll.y)
    }

    if (entry.returnFocus?.isConnected) {
      entry.returnFocus.focus({ preventScroll: true })
    } else {
      window.dispatchEvent(new Event('duo:restore-focus'))
    }
  }
}
