'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Me, Track } from '@/lib/types'
import { api, ApiError } from '@/lib/client/api'
import { clearOwnedStorage } from '@/lib/client/timer'
import { Sheet } from '@/components/ui/Sheet'

export function AccountSheet({ me, open, onClose }: { me: Me; open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} title="Account" onClose={onClose}>
      <div className="space-y-6">
        <div>
          <p className="meta">Signed in as</p>
          <p className="mt-1 text-[1.0625rem] leading-6 font-semibold text-ink">{me.name}</p>
          <p className="meta">{me.nickname}</p>
        </div>
        <hr className="rule" />
        <TrackManager />
        <hr className="rule" />
        <PasswordChange />
        <hr className="rule" />
        <SignOut />
      </div>
    </Sheet>
  )
}

function TrackManager() {
  const [tracks, setTracks] = useState<Track[] | null>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<number | null>(null)
  const [editName, setEditName] = useState('')

  async function load() {
    if (tracks) return
    try { setTracks(await api.tracks()) } catch { setError('Couldn’t load tracks.') }
  }

  return (
    <details className="group" onToggle={(e) => { if ((e.target as HTMLDetailsElement).open) void load() }}>
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between text-[1rem] font-semibold text-ink">
        <span>Tracks</span>
        <span className="meta group-open:hidden">Show</span>
        <span className="meta hidden group-open:inline">Hide</span>
      </summary>
      <div className="mt-3 space-y-3">
        <p className="meta">Add or rename tracks. Use tracks to group tasks and goals.</p>
        {error ? <p role="alert" className="error-text">{error}</p> : null}
        {tracks ? (
          <ul className="space-y-2">
            {tracks.map(t => (
              <li key={t.id} className="flex items-center gap-2">
                {editing === t.id ? (
                  <form className="flex w-full items-center gap-2" onSubmit={async (e) => {
                    e.preventDefault(); if (!editName.trim() || busy) return; setBusy(true); setError(null)
                    try { const u = await api.renameTrack(t.id, editName.trim()); setTracks(ts => ts?.map(x => x.id === u.id ? u : x) ?? null); setEditing(null) }
                    catch { setError('Couldn’t rename track. Try again.') } finally { setBusy(false) }
                  }}>
                    <label className="sr-only" htmlFor={`track-${t.id}`}>Track name</label>
                    <input id={`track-${t.id}`} className="field" value={editName} onChange={e => setEditName(e.target.value)} />
                    <button className="btn-primary" type="submit" disabled={busy}>Save</button>
                    <button className="btn-ghost" type="button" onClick={() => setEditing(null)}>Cancel</button>
                  </form>
                ) : (
                  <>
                    <span className="flex-1 text-[1rem] text-ink">{t.name}</span>
                    <button className="btn-link" type="button" onClick={() => { setEditing(t.id); setEditName(t.name) }}>Rename</button>
                  </>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="meta">Loading…</p>}
        <form className="flex items-end gap-2" onSubmit={async (e) => {
          e.preventDefault(); if (!name.trim() || busy) return; setBusy(true); setError(null)
          try { const t = await api.createTrack(name.trim()); setTracks(ts => [...(ts ?? []), t]); setName('') }
          catch { setError('Couldn’t add track. Try again.') } finally { setBusy(false) }
        }}>
          <div className="min-w-0 flex-1">
            <label className="field-label" htmlFor="new-track">New track</label>
            <input id="new-track" className="field" value={name} onChange={e => setName(e.target.value)} placeholder="Track name" />
          </div>
          <button className="btn-primary" type="submit" disabled={busy || !name.trim()}>Add track</button>
        </form>
      </div>
    </details>
  )
}

function PasswordChange() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [repeat, setRepeat] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (next !== repeat) { setMsg({ kind: 'err', text: 'The new passwords do not match.' }); return }
    if (next.length < 10) { setMsg({ kind: 'err', text: 'Use at least 10 characters.' }); return }
    setBusy(true); setMsg(null)
    try {
      await api.changePassword(current, next)
      setCurrent(''); setNext(''); setRepeat('')
      setMsg({ kind: 'ok', text: 'Password changed.' })
    } catch (err) {
      if (err instanceof ApiError && err.code === 'limited') setMsg({ kind: 'err', text: 'Too many attempts. Try again later.' })
      else setMsg({ kind: 'err', text: 'Couldn’t change password. Check your current password.' })
    } finally { setBusy(false) }
  }

  return (
    <details className="group">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between text-[1rem] font-semibold text-ink">
        <span>Change password</span>
        <span className="meta group-open:hidden">Show</span>
        <span className="meta hidden group-open:inline">Hide</span>
      </summary>
      <form className="mt-3 space-y-3" onSubmit={submit}>
        <div><label className="field-label" htmlFor="pw-current">Current password</label><input id="pw-current" type="password" autoComplete="current-password" className="field" value={current} onChange={e => setCurrent(e.target.value)} required /></div>
        <div><label className="field-label" htmlFor="pw-next">New password</label><input id="pw-next" type="password" autoComplete="new-password" className="field" value={next} onChange={e => setNext(e.target.value)} required minLength={10} /></div>
        <div><label className="field-label" htmlFor="pw-repeat">Repeat new password</label><input id="pw-repeat" type="password" autoComplete="new-password" className="field" value={repeat} onChange={e => setRepeat(e.target.value)} required minLength={10} /></div>
        {msg ? <p role={msg.kind === 'err' ? 'alert' : 'status'} className={msg.kind === 'err' ? 'error-text' : 'meta text-pine'}>{msg.text}</p> : null}
        <div className="sheet-actions">
          <button className="btn-primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
        </div>
      </form>
    </details>
  )
}

function SignOut() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function signOut() {
    setBusy(true)
    setError(null)
    try {
      await api.logout()
      clearOwnedStorage()
      router.replace('/login')
      router.refresh()
    } catch {
      setError('Couldn’t sign out. Try again.')
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <div className="sheet-actions">
        <button type="button" className="btn-ghost" disabled={busy} onClick={() => void signOut()}>
          {busy ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
      {error ? <p role="alert" className="error-text">{error}</p> : null}
    </div>
  )
}
