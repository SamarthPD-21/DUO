'use client'

import { useEffect, useState } from 'react'
import type { Problem, ProblemIn, Stats } from '@/lib/types'
import { api } from '@/lib/client/api'
import { Sheet } from '@/components/ui/Sheet'

export function SettingsSheet({ open, onClose, judges, target, onSaved }: { open: boolean; onClose: () => void; judges: Stats[]; target: number; onSaved: () => Promise<void> }) {
  const [t, setT] = useState(String(target))
  const [lc, setLc] = useState(judges.find(j=>j.platform==='leetcode')?.handle ?? '')
  const [cf, setCf] = useState(judges.find(j=>j.platform==='codeforces')?.handle ?? '')
  const [cc, setCc] = useState(judges.find(j=>j.platform==='codechef')?.handle ?? '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<null | 'leetcode' | 'codeforces' | 'codechef'>(null)
  const [pending, setPending] = useState<{ leetcode: string; codeforces: string; codechef: string } | null>(null)

  async function save(handles: { leetcode: string; codeforces: string; codechef: string }) {
    setBusy(true); setErr(null)
    try {
      await api.setTarget(Math.max(1, Math.min(20, Number(t) || 3)))
      await api.setHandles(handles)
      await onSaved(); onClose()
    } catch { setErr('Couldn’t save settings. Try again.') } finally { setBusy(false) }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const handles = { leetcode: lc.trim(), codeforces: cf.trim(), codechef: cc.trim() }
    const removed = (['leetcode', 'codeforces', 'codechef'] as const).find((p) => (judges.find(j => j.platform === p)?.handle ?? '') && !handles[p])
    if (removed) { setPending(handles); setConfirm(removed); return }
    void save(handles)
  }

  return (
    <Sheet open={open} title="Handles and target" onClose={onClose}>
      <form className="space-y-3" onSubmit={submit}>
        <div><label className="field-label" htmlFor="target">Daily target</label><input id="target" type="number" min={1} max={20} className="field" value={t} onChange={e=>setT(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="lc">LeetCode handle</label><input id="lc" className="field" value={lc} onChange={e=>setLc(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="cf">Codeforces handle</label><input id="cf" className="field" value={cf} onChange={e=>setCf(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="cc">CodeChef handle</label><input id="cc" className="field" value={cc} onChange={e=>setCc(e.target.value)} /></div>
        <p className="meta">Leave a handle empty to disconnect it. Disconnecting removes synced history for that judge.</p>
        {confirm ? (
          <div role="group" aria-label="Disconnect confirmation" className="space-y-2 border border-rule p-3">
            <p className="text-[1rem] font-semibold text-ink">Disconnect this handle?</p>
            <p className="meta">This removes synced history for this judge. Manual problem logs stay.</p>
            <div className="flex gap-2">
              <button type="button" className="btn-primary" onClick={() => { const h = pending; setConfirm(null); setPending(null); if (h) void save(h) }}>Disconnect</button>
              <button type="button" className="btn-ghost" onClick={() => { setConfirm(null); setPending(null) }}>Cancel</button>
            </div>
          </div>
        ) : null}
        {err ? <p role="alert" className="error-text">{err}</p> : null}
        <div className="sheet-actions"><button type="submit" className="btn-primary" disabled={busy || !!confirm}>{busy ? 'Saving…' : 'Save'}</button></div>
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
    <Sheet open={open} title="Log problem" onClose={onClose}>
      <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(null); try { await api.createProblem({ title: title.trim(), url: url.trim(), platform, difficulty, topics: topics.split(',').map(s=>s.trim()).filter(Boolean), notes, solvedOn }); await onSaved(); onClose() } catch { setErr('Couldn’t save problem. Try again.') } finally { setBusy(false) } }}>
        <div><label className="field-label" htmlFor="p-title">Title</label><input id="p-title" className="field" value={title} onChange={e=>setTitle(e.target.value)} required maxLength={160} /></div>
        <div><label className="field-label" htmlFor="p-url">Link</label><input id="p-url" className="field" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://..." /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="field-label" htmlFor="p-platform">Platform</label><select id="p-platform" className="field" value={platform} onChange={e=>setPlatform(e.target.value as ProblemIn['platform'])}><option value="leetcode">LeetCode</option><option value="codeforces">Codeforces</option><option value="codechef">CodeChef</option><option value="other">Other</option></select></div>
          <div><label className="field-label" htmlFor="p-diff">Difficulty</label><select id="p-diff" className="field" value={difficulty} onChange={e=>setDifficulty(e.target.value as ProblemIn['difficulty'])}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option><option value="unknown">Unknown</option></select></div>
        </div>
        <div><label className="field-label" htmlFor="p-topics">Topics (comma separated)</label><input id="p-topics" className="field" value={topics} onChange={e=>setTopics(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="p-date">Solved on</label><input id="p-date" type="date" className="field" value={solvedOn} onChange={e=>setSolvedOn(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="p-notes">Notes</label><textarea id="p-notes" className="field min-h-[88px]" value={notes} onChange={e=>setNotes(e.target.value)} maxLength={4000} /></div>
        {err ? <p role="alert" className="error-text">{err}</p> : null}
        <button type="submit" className="btn-primary" disabled={busy || !title.trim()}>{busy ? 'Saving…' : 'Save problem'}</button>
      </form>
    </Sheet>
  )
}

export function ProblemLogSheet({ open, onClose, onChanged }: { open: boolean; onClose: () => void; onChanged: () => Promise<void> }) {
  const [items, setItems] = useState<Problem[]>([])
  const [next, setNext] = useState<number | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState<number | null>(null)
  const [editing, setEditing] = useState<Problem | null>(null)
  const [loading, setLoading] = useState(false)

  async function load(before?: number) {
    setLoading(true)
    try {
      const p = await api.problems(before)
      setItems(prev => before ? [...prev, ...p.items.filter(x => !prev.some(y => y.id === x.id))] : p.items)
      setNext(p.next)
      setErr(null)
    } catch { setErr('Couldn’t load problem log.') } finally { setLoading(false) }
  }

  useEffect(() => {
    if (!open) return
    let cancelled = false
    const t = window.setTimeout(async () => {
      setLoading(true)
      try {
        const p = await api.problems()
        if (cancelled) return
        setItems(p.items)
        setNext(p.next)
        setErr(null)
      } catch { if (!cancelled) setErr('Couldn’t load problem log.') } finally { if (!cancelled) setLoading(false) }
    }, 0)
    return () => { cancelled = true; window.clearTimeout(t) }
  }, [open])

  return (
    <Sheet open={open} title="Problem log" onClose={onClose}>
      <div className="space-y-3">
        {err ? <p role="alert" className="error-text">{err}</p> : null}
        {items.length === 0 && !loading ? <p className="meta">No logged problems.</p> : items.map(p => (
          <div key={p.id} className="border-b border-rule pb-3">
            <p className="text-[1rem] text-ink break-words">{p.title}</p>
            <p className="meta">{p.platform} · {p.solvedOn}{p.revisitOn ? ` · next review ${p.revisitOn}` : ''}</p>
            <div className="flex gap-2">
              <button type="button" className="btn-link" onClick={() => setEditing(p)}>Edit</button>
              <button type="button" className="btn-link" disabled={busy === p.id} onClick={async () => { setBusy(p.id); setErr(null); try { await api.deleteProblem(p.id); setItems(v => v.filter(x=>x.id!==p.id)); await onChanged() } catch { setErr('Couldn’t delete problem. Try again.') } finally { setBusy(null) } }}>Delete</button>
            </div>
          </div>
        ))}
        {next != null ? <button type="button" className="btn-link" disabled={loading} onClick={() => void load(next)}>{loading ? 'Loading…' : 'Load more'}</button> : null}
      </div>
      <EditProblemSheet problem={editing} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); await load(); await onChanged() }} />
    </Sheet>
  )
}

function EditProblemSheet({ problem, onClose, onSaved }: { problem: Problem | null; onClose: () => void; onSaved: () => Promise<void> }) {
  if (!problem) return null
  return <EditProblemInner key={problem.id} problem={problem} onClose={onClose} onSaved={onSaved} />
}
function EditProblemInner({ problem, onClose, onSaved }: { problem: Problem; onClose: () => void; onSaved: () => Promise<void> }) {
  const [title, setTitle] = useState(problem.title)
  const [url, setUrl] = useState(problem.url)
  const [platform, setPlatform] = useState<ProblemIn['platform']>(problem.platform)
  const [difficulty, setDifficulty] = useState<ProblemIn['difficulty']>(problem.difficulty)
  const [topics, setTopics] = useState(problem.topics.join(', '))
  const [notes, setNotes] = useState(problem.notes)
  const [solvedOn, setSolvedOn] = useState(problem.solvedOn)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  return (
    <Sheet open={true} title="Edit problem" onClose={onClose}>
      <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(null); try { await api.updateProblem(problem.id, { title: title.trim(), url: url.trim(), platform, difficulty, topics: topics.split(',').map(s=>s.trim()).filter(Boolean), notes, solvedOn }); await onSaved() } catch { setErr('Couldn’t save problem. Try again.') } finally { setBusy(false) } }}>
        <div><label className="field-label" htmlFor="ep-title">Title</label><input id="ep-title" className="field" value={title} onChange={e=>setTitle(e.target.value)} required maxLength={160} /></div>
        <div><label className="field-label" htmlFor="ep-url">Link</label><input id="ep-url" className="field" value={url} onChange={e=>setUrl(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="field-label" htmlFor="ep-platform">Platform</label><select id="ep-platform" className="field" value={platform} onChange={e=>setPlatform(e.target.value as ProblemIn['platform'])}><option value="leetcode">LeetCode</option><option value="codeforces">Codeforces</option><option value="codechef">CodeChef</option><option value="other">Other</option></select></div>
          <div><label className="field-label" htmlFor="ep-diff">Difficulty</label><select id="ep-diff" className="field" value={difficulty} onChange={e=>setDifficulty(e.target.value as ProblemIn['difficulty'])}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option><option value="unknown">Unknown</option></select></div>
        </div>
        <div><label className="field-label" htmlFor="ep-topics">Topics (comma separated)</label><input id="ep-topics" className="field" value={topics} onChange={e=>setTopics(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="ep-date">Solved on</label><input id="ep-date" type="date" className="field" value={solvedOn} onChange={e=>setSolvedOn(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="ep-notes">Notes</label><textarea id="ep-notes" className="field min-h-[88px]" value={notes} onChange={e=>setNotes(e.target.value)} maxLength={4000} /></div>
        {err ? <p role="alert" className="error-text">{err}</p> : null}
        <button type="submit" className="btn-primary" disabled={busy || !title.trim()}>{busy ? 'Saving…' : 'Save changes'}</button>
      </form>
    </Sheet>
  )
}
