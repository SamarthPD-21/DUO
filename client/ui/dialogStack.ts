"use client";

type Entry = {
  token: number;
  pushed: boolean;
  closedByPop: boolean;
  close: () => void;
  returnFocus: HTMLElement | null;
  trigger: TriggerMemo | null;
};

/** Enough about the element that opened a dialog to find its replacement if it was re-rendered. */
type TriggerMemo = { id: string; signature: string; index: number };

const FOCUSABLE = 'button, a[href], summary, input, select, textarea, [tabindex]:not([tabindex="-1"])';

function signatureOf(el: HTMLElement): string {
  const label = el.getAttribute("aria-label") ?? el.textContent ?? "";
  return `${el.tagName}|${label.replace(/\s+/g, " ").trim()}`;
}

/** Focusable elements outside closed dialogs, so a just-closed sheet's own buttons never match. */
function candidates(signature: string): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) =>
      !el.closest("dialog:not([open])") && !el.hasAttribute("disabled") && signatureOf(el) === signature,
  );
}

function remember(el: HTMLElement | null): TriggerMemo | null {
  if (!el || el === document.body) return null;
  const signature = signatureOf(el);
  return { id: el.id, signature, index: Math.max(0, candidates(signature).indexOf(el)) };
}

/** The original trigger, or the element that replaced it after a re-render (same id, or same label and position). */
function findTrigger(entry: Entry): HTMLElement | null {
  if (entry.returnFocus?.isConnected) return entry.returnFocus;
  const memo = entry.trigger;
  if (!memo) return null;
  if (memo.id) {
    const byId = document.getElementById(memo.id);
    if (byId) return byId;
  }
  const matches = candidates(memo.signature);
  return matches[Math.min(memo.index, matches.length - 1)] ?? null;
}

let seq = 0;
let pendingBack = 0;
let scrollLockCount = 0;
let savedOverflow = "";
let savedScroll = { x: 0, y: 0 };
let listenerAttached = false;
let drainTimer: number | null = null;

const stack: Entry[] = [];
const pushedTokens = new Set<number>();
const pushQueue: Array<() => void> = [];

function stateToken(): number | undefined {
  if (typeof window === "undefined") return undefined;
  const st: unknown = window.history.state;
  if (st && typeof st === "object" && "duoSheet" in st) {
    const val = (st as { duoSheet?: unknown }).duoSheet;
    return typeof val === "number" ? val : undefined;
  }
  return undefined;
}

function drainPushQueue() {
  if (drainTimer !== null) {
    window.clearTimeout(drainTimer);
    drainTimer = null;
  }
  while (pushQueue.length > 0 && pendingBack === 0) {
    const fn = pushQueue.shift();
    fn?.();
  }
}

function onPopState() {
  if (pendingBack > 0) {
    pendingBack -= 1;
    if (pendingBack === 0) drainPushQueue();
    return;
  }
  const top = stack[stack.length - 1];
  if (!top || !top.pushed) return;
  if (stateToken() !== top.token) {
    stack.pop();
    pushedTokens.delete(top.token);
    top.closedByPop = true;
    top.close();
  }
}

function ensureListener() {
  if (listenerAttached || typeof window === "undefined") return;
  window.addEventListener("popstate", onPopState);
  listenerAttached = true;
}

function pushEntryHistory(entry: Entry) {
  if (typeof window === "undefined") return;
  const base = window.history.state && typeof window.history.state === "object" ? window.history.state : {};
  window.history.pushState({ ...base, duoSheet: entry.token }, "");
  entry.pushed = true;
  pushedTokens.add(entry.token);
}

export function registerDialogSession(onClose: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  ensureListener();

  const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (scrollLockCount === 0) {
    savedScroll = { x: window.scrollX, y: window.scrollY };
    savedOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
  }
  scrollLockCount += 1;

  const entry: Entry = {
    token: ++seq,
    pushed: false,
    closedByPop: false,
    close: onClose,
    returnFocus,
    trigger: remember(returnFocus),
  };
  stack.push(entry);

  let cleaned = false;
  const schedulePush = () => {
    if (!cleaned) pushEntryHistory(entry);
  };

  if (pendingBack === 0) {
    schedulePush();
  } else {
    pushQueue.push(schedulePush);
    if (drainTimer === null) {
      drainTimer = window.setTimeout(() => {
        pendingBack = 0;
        drainPushQueue();
      }, 100);
    }
  }

  return () => {
    if (cleaned) return;
    cleaned = true;

    const idx = stack.indexOf(entry);
    if (idx !== -1) stack.splice(idx, 1);

    const qIdx = pushQueue.indexOf(schedulePush);
    if (qIdx !== -1) pushQueue.splice(qIdx, 1);

    if (!entry.closedByPop && entry.pushed) {
      const cur = stateToken();
      pushedTokens.delete(entry.token);
      if (cur !== undefined && (cur === entry.token || pushedTokens.has(cur))) {
        pendingBack += 1;
        window.history.back();
      }
    } else {
      pushedTokens.delete(entry.token);
    }

    scrollLockCount = Math.max(0, scrollLockCount - 1);
    if (scrollLockCount === 0) {
      document.documentElement.style.overflow = savedOverflow;
      window.scrollTo(savedScroll.x, savedScroll.y);
    }

    const trigger = findTrigger(entry);
    if (trigger) {
      trigger.focus({ preventScroll: true });
    } else {
      window.dispatchEvent(new Event("duo:restore-focus"));
    }
  };
}
