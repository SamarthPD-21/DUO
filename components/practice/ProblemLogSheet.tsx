'use client'

import { useEffect, useState } from 'react'
import type { Problem, ProblemIn } from '@/lib/types'
import { api, ApiError } from '@/lib/client/api'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { changedFields } from '@/components/ui/changes'
import { Sheet } from '@/components/ui/Sheet'
import { platformName } from '@/components/ui/SolvePicker'
import { GoneNotice } from '@/components/ui/GoneNotice'

export function ProblemLogSheet({ open, onClose, onChanged }: { open: boolean; onClose: () => void; onChanged: () => Promise<void> }) {
  const [items, setItems] = useState<Problem[]>([])
  const [next, setNext] = useState<number | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState<number | null>(null)
  const [editing, setEditing] = useState<Problem | null>(null)
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState<Problem | null>(null)

  async function remove(p: Problem) {
    setDeleting(null)
    setBusy(p.id)
    setErr(null)
    try {
      await api.deleteProblem(p.id)
      setItems((v) => v.filter((x) => x.id !== p.id))
      await onChanged()
    } catch (e) {
      if (e instanceof ApiError && e.code === 'missing') {
        setItems((v) => v.filter((x) => x.id !== p.id))
        await onChanged()
      } else {
        setErr('Couldn’t delete problem. Try again.')
      }
    } finally {
      setBusy(null)
    }
  }

  async function load(before?: number) {
    setLoading(true)
    try {
      const p = await api.problems(before)
      setItems((prev) => (before ? [...prev, ...p.items.filter((x) => !prev.some((y) => y.id === x.id))] : p.items))
      setNext(p.next)
      setErr(null)
    } catch {
      setErr('Couldn’t load problem log.')
    } finally {
      setLoading(false)
    }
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
      } catch {
        if (!cancelled) setErr('Couldn’t load problem log.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, 0)
    return () => { cancelled = true; window.clearTimeout(t) }
  }, [open])

  return (
    <Sheet open={open} title="Problem log" onClose={onClose} busy={busy !== null}>
      <div className="space-y-3">
        {err ? <p role="alert" className="error-text">{err}</p> : null}
        {items.length === 0 && !loading ? <p className="meta">No logged problems.</p> : items.map((p) => (
          <div key={p.id} className="border-b border-rule pb-3">
            <p className="text-[1rem] text-ink break-words">{p.title}</p>
            <p className="meta">{platformName(p.platform)} · {p.solvedOn}{p.revisitOn ? ` · next review ${p.revisitOn}` : ''}</p>
            <div className="flex gap-3">
              <button type="button" className="btn-link min-w-[44px]" onClick={() => setEditing(p)}>Edit</button>
              <button type="button" className="btn-link min-w-[44px]" disabled={busy === p.id} onClick={() => setDeleting(p)}>Delete</button>
            </div>
          </div>
        ))}
        {next != null ? <button type="button" className="btn-link" disabled={loading} onClick={() => void load(next)}>{loading ? 'Loading…' : 'Load more'}</button> : null}
      </div>
      <ConfirmDialog open={deleting !== null} title="Delete this problem?" description={deleting ? `This removes “${deleting.title}” and its review schedule from your log.` : ''} confirmLabel="Delete problem" onConfirm={() => { if (deleting) void remove(deleting) }} onCancel={() => setDeleting(null)} />
      <EditProblemSheet problem={editing} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); await load(); await onChanged() }} />
    </Sheet>
  )
}

function EditProblemSheet({ problem, onClose, onSaved }: { problem: Problem | null; onClose: () => void; onSaved: () => Promise<void> }) {
  if (!problem) return null
  return <EditProblemInner key={problem.id} problem={problem} onClose={onClose} onSaved={onSaved} />
}

export function parseTopics(value: string): string[] {
  return value.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
}

function EditProblemInner({ problem, onClose, onSaved }: { problem: Problem; onClose: () => void; onSaved: () => Promise<void> }) {
  const [title, setTitle] = useState(problem.title)
  const [url, setUrl] = useState(problem.url)
  const [urlEdited, setUrlEdited] = useState(false)
  const [platform, setPlatform] = useState<ProblemIn['platform']>(problem.platform)
  const [difficulty, setDifficulty] = useState<ProblemIn['difficulty']>(problem.difficulty)
  const [topics, setTopics] = useState(problem.topics.join(', '))
  const [notes, setNotes] = useState(problem.notes)
  const [solvedOn, setSolvedOn] = useState(problem.solvedOn)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [gone, setGone] = useState(false)

  const draft = (): ProblemIn => ({ title: title.trim(), url: url.trim(), platform, difficulty, topics: parseTopics(topics), notes, solvedOn })

  async function saveAsNew() {
    setBusy(true)
    setErr(null)
    try {
      await api.createProblem(draft())
      await onSaved()
    } catch {
      setErr('Couldn’t save as a new problem. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={true} title="Edit problem" onClose={onClose} busy={busy}>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault()
        if (gone) return
        setBusy(true)
        setErr(null)
        try {
          const base: ProblemIn = { title: problem.title, url: problem.url, platform: problem.platform, difficulty: problem.difficulty, topics: problem.topics, notes: problem.notes, solvedOn: problem.solvedOn }
          const patch = changedFields(base, draft())
          // Never send back a link the person didn't touch: an imported value may not be shown as-is.
          if (!urlEdited) delete patch.url
          if (Object.keys(patch).length > 0) await api.updateProblem(problem.id, patch)
          await onSaved()
        } catch (e2) {
          if (e2 instanceof ApiError && e2.code === 'missing') {
            setGone(true)
            setErr(null)
          } else if (e2 instanceof ApiError && e2.code === 'conflict') {
            setErr('You already logged this link on that day.')
          } else {
            setErr('Couldn’t save problem. Try again.')
          }
        } finally {
          setBusy(false)
        }
      }}>
        {gone ? <GoneNotice what="problem" busy={busy} onSaveAsNew={() => void saveAsNew()} onDiscard={() => void onSaved()} /> : null}
        <div><label className="field-label" htmlFor="ep-title">Title</label><input id="ep-title" className="field" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={160} /></div>
        <div><label className="field-label" htmlFor="ep-url">Link</label><input id="ep-url" className="field" value={url} onChange={(e) => { setUrl(e.target.value); setUrlEdited(true) }} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="field-label" htmlFor="ep-platform">Platform</label><select id="ep-platform" className="field" value={platform} onChange={(e) => setPlatform(e.target.value as ProblemIn['platform'])}><option value="leetcode">LeetCode</option><option value="codeforces">Codeforces</option><option value="codechef">CodeChef</option><option value="other">Other</option></select></div>
          <div><label className="field-label" htmlFor="ep-diff">Difficulty</label><select id="ep-diff" className="field" value={difficulty} onChange={(e) => setDifficulty(e.target.value as ProblemIn['difficulty'])}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option><option value="unknown">Unknown</option></select></div>
        </div>
        <div><label className="field-label" htmlFor="ep-topics">Topics (comma separated)</label><input id="ep-topics" className="field" value={topics} onChange={(e) => setTopics(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="ep-date">Solved on</label><input id="ep-date" type="date" className="field" value={solvedOn} onChange={(e) => setSolvedOn(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="ep-notes">Notes</label><textarea id="ep-notes" className="field min-h-[88px]" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} /></div>
        {err ? <p role="alert" className="error-text">{err}</p> : null}
        {!gone ? (
          <div className="sheet-actions">
            <button type="submit" className="btn-primary" disabled={busy || !title.trim()}>{busy ? 'Saving…' : 'Save changes'}</button>
          </div>
        ) : null}
      </form>
    </Sheet>
  )
}
