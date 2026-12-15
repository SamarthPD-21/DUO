'use client'

import { useState } from 'react'
import type { J, ProblemIn, Stats } from '@/lib/types'
import { api, ApiError } from '@/lib/client/api'
import { saveSettings, type SettingsPatch } from './settingsApi'
import { Sheet } from '@/components/ui/Sheet'
import { platformName } from '@/components/ui/SolvePicker'
import { parseTopics } from './ProblemLogSheet'

export { ProblemLogSheet } from './ProblemLogSheet'

const JUDGES = ['leetcode', 'codeforces', 'codechef'] as const

function settingsError(e: unknown): string {
  const judge = e instanceof ApiError && e.code === 'invalid' ? JUDGES.find((p) => p === e.field) : undefined
  if (judge) return `That ${platformName(judge)} handle doesn’t look right. Nothing was saved.`
  if (e instanceof ApiError && e.code === 'invalid' && e.field === 'target') return 'Daily target must be between 1 and 20. Nothing was saved.'
  return 'Couldn’t save settings. Nothing was changed. Try again.'
}

export function SettingsSheet({ open, onClose, judges, target, onSaved }: { open: boolean; onClose: () => void; judges: Stats[]; target: number; onSaved: () => Promise<void> }) {
  // What the form showed when it opened: only fields that differ from this are sent.
  const [base] = useState(() => {
    const handle = (p: J) => judges.find((j) => j.platform === p)?.handle ?? ''
    const handles: Record<J, string> = { leetcode: handle('leetcode'), codeforces: handle('codeforces'), codechef: handle('codechef') }
    return { target, handles }
  })
  const [t, setT] = useState(String(target))
  const [lc, setLc] = useState(base.handles.leetcode)
  const [cf, setCf] = useState(base.handles.codeforces)
  const [cc, setCc] = useState(base.handles.codechef)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [confirmQueue, setConfirmQueue] = useState<J[]>([])
  const [pending, setPending] = useState<SettingsPatch | null>(null)

  async function save(patch: SettingsPatch) {
    setBusy(true)
    setErr(null)
    try {
      if (Object.keys(patch).length > 0) {
        await saveSettings(patch)
        // New or changed handles: ask for a sync so fresh judge activity arrives without waiting for
        // the 20-minute cycle, then refresh again once it has finished.
        if (JUDGES.some((p) => patch[p] !== undefined)) void api.sync(false).then(onSaved).catch(() => {})
      }
      await onSaved()
      onClose()
    } catch (e) {
      setErr(settingsError(e))
    } finally {
      setBusy(false)
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const nextTarget = Number(t)
    if (!Number.isInteger(nextTarget) || nextTarget < 1 || nextTarget > 20) {
      setErr('Daily target must be a whole number from 1 to 20.')
      return
    }
    const draft: Record<J, string> = { leetcode: lc.trim(), codeforces: cf.trim(), codechef: cc.trim() }
    const patch: SettingsPatch = {}
    for (const p of JUDGES) if (draft[p] !== base.handles[p]) patch[p] = draft[p]
    if (nextTarget !== base.target) patch.target = nextTarget
    const replaced = JUDGES.filter((p) => Boolean(base.handles[p]) && patch[p] !== undefined)
    if (replaced.length > 0) {
      setPending(patch)
      setConfirmQueue(replaced)
      return
    }
    void save(patch)
  }

  const activeConfirm = confirmQueue[0] ?? null
  const isDisconnect = activeConfirm !== null && pending !== null && pending[activeConfirm] === ''

  function advanceConfirm() {
    const rest = confirmQueue.slice(1)
    if (rest.length > 0) {
      setConfirmQueue(rest)
      return
    }
    const h = pending
    setConfirmQueue([])
    setPending(null)
    if (h) void save(h)
  }

  return (
    <Sheet open={open} title="Handles and target" onClose={onClose} busy={busy}>
      <form className="space-y-3" onSubmit={submit}>
        <div><label className="field-label" htmlFor="target">Daily target</label><input id="target" type="number" min={1} max={20} className="field" value={t} onChange={(e) => setT(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="lc">LeetCode handle</label><input id="lc" className="field" value={lc} onChange={(e) => setLc(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="cf">Codeforces handle</label><input id="cf" className="field" value={cf} onChange={(e) => setCf(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="cc">CodeChef handle</label><input id="cc" className="field" value={cc} onChange={(e) => setCc(e.target.value)} /></div>
        <p className="meta">Leave a handle empty to disconnect it. Changing or disconnecting a handle removes synced history for that judge.</p>
        {activeConfirm ? (
          <div role="group" aria-label={isDisconnect ? 'Disconnect confirmation' : 'Handle change confirmation'} className="space-y-2 border border-rule p-3">
            <p className="text-[1rem] font-semibold text-ink">
              {isDisconnect ? 'Disconnect this handle?' : `Change ${platformName(activeConfirm)} handle?`}
            </p>
            <p className="meta">
              {isDisconnect
                ? `Disconnecting ${platformName(activeConfirm)} removes synced history for this judge. Manual problem logs stay.`
                : 'This removes synced history for this judge. Manual problem logs stay.'}
            </p>
            <div className="flex gap-2">
              <button type="button" className="btn-primary" onClick={advanceConfirm}>
                {isDisconnect ? 'Disconnect' : 'Change handle'}
              </button>
              <button type="button" className="btn-ghost" onClick={() => { setConfirmQueue([]); setPending(null) }}>Cancel</button>
            </div>
          </div>
        ) : null}
        {err ? <p role="alert" className="error-text">{err}</p> : null}
        <div className="sheet-actions">
          <button type="submit" className="btn-primary" disabled={busy || confirmQueue.length > 0}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Sheet>
  )
}

export function LogProblemSheet({ open, onClose, date, onSaved }: { open: boolean; onClose: () => void; date: string; onSaved: () => Promise<void> }) {
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [platform, setPlatform] = useState<ProblemIn['platform']>('other')
  const [difficulty, setDifficulty] = useState<ProblemIn['difficulty']>('unknown')
  const [topics, setTopics] = useState('')
  const [notes, setNotes] = useState('')
  const [solvedOn, setSolvedOn] = useState(date)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  return (
    <Sheet open={open} title="Log problem" onClose={onClose} busy={busy}>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setErr(null)
        try {
          await api.createProblem({ title: title.trim(), url: url.trim(), platform, difficulty, topics: parseTopics(topics), notes, solvedOn })
          await onSaved()
          onClose()
        } catch {
          setErr('Couldn’t save problem. Try again.')
        } finally {
          setBusy(false)
        }
      }}>
        <div><label className="field-label" htmlFor="p-title">Title</label><input id="p-title" className="field" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={160} /></div>
        <div><label className="field-label" htmlFor="p-url">Link</label><input id="p-url" className="field" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="field-label" htmlFor="p-platform">Platform</label><select id="p-platform" className="field" value={platform} onChange={(e) => setPlatform(e.target.value as ProblemIn['platform'])}><option value="leetcode">LeetCode</option><option value="codeforces">Codeforces</option><option value="codechef">CodeChef</option><option value="other">Other</option></select></div>
          <div><label className="field-label" htmlFor="p-diff">Difficulty</label><select id="p-diff" className="field" value={difficulty} onChange={(e) => setDifficulty(e.target.value as ProblemIn['difficulty'])}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option><option value="unknown">Unknown</option></select></div>
        </div>
        <div><label className="field-label" htmlFor="p-topics">Topics (comma separated)</label><input id="p-topics" className="field" value={topics} onChange={(e) => setTopics(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="p-date">Solved on</label><input id="p-date" type="date" className="field" value={solvedOn} onChange={(e) => setSolvedOn(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="p-notes">Notes</label><textarea id="p-notes" className="field min-h-[88px]" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} /></div>
        {err ? <p role="alert" className="error-text">{err}</p> : null}
        <div className="sheet-actions">
          <button type="submit" className="btn-primary" disabled={busy || !title.trim()}>{busy ? 'Saving…' : 'Save problem'}</button>
        </div>
      </form>
    </Sheet>
  )
}
