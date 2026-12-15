'use client'

import { useState } from 'react'
import type { Track } from '@/lib/types'
import { api } from '@/lib/client/api'
import { SECTION_SUMMARY } from './accountParts'

/** Lists this person's tracks once opened, and lets them add or rename one. */
export function TrackManager() {
  const [tracks, setTracks] = useState<Track[] | null>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<number | null>(null)
  const [editName, setEditName] = useState('')

  async function load() {
    if (tracks) return
    try {
      setTracks(await api.tracks())
    } catch {
      setError('Couldn’t load tracks.')
    }
  }

  async function rename(e: React.FormEvent, id: number) {
    e.preventDefault()
    if (!editName.trim() || busy) return
    setBusy(true)
    setError(null)
    try {
      const u = await api.renameTrack(id, editName.trim())
      setTracks((ts) => ts?.map((x) => (x.id === u.id ? u : x)) ?? null)
      setEditing(null)
    } catch {
      setError('Couldn’t rename track. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim() || busy) return
    setBusy(true)
    setError(null)
    try {
      const t = await api.createTrack(name.trim())
      setTracks((ts) => [...(ts ?? []), t])
      setName('')
    } catch {
      setError('Couldn’t add track. Try again.')
    } finally {
      setBusy(false)
    }
  }

  function startRename(t: Track) {
    setEditing(t.id)
    setEditName(t.name)
  }

  return (
    <details
      className="group"
      onToggle={(e) => {
        if ((e.target as HTMLDetailsElement).open) void load()
      }}
    >
      <summary className={SECTION_SUMMARY}>
        <span>Tracks</span>
        <span className="meta group-open:hidden">Show</span>
        <span className="meta hidden group-open:inline">Hide</span>
      </summary>
      <div className="mt-3 space-y-3">
        <p className="meta">Add or rename tracks. Use tracks to group tasks and goals.</p>
        {error ? <p role="alert" className="error-text">{error}</p> : null}
        {tracks ? (
          <ul className="space-y-2">
            {tracks.map((t) => (
              <li key={t.id} className="flex items-center gap-2">
                {editing === t.id ? (
                  <form className="flex w-full items-center gap-2" onSubmit={(e) => rename(e, t.id)}>
                    <label className="sr-only" htmlFor={`track-${t.id}`}>Track name</label>
                    <input
                      id={`track-${t.id}`}
                      className="field"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                    <button className="btn-primary" type="submit" disabled={busy}>Save</button>
                    <button className="btn-ghost" type="button" onClick={() => setEditing(null)}>Cancel</button>
                  </form>
                ) : (
                  <>
                    <span className="flex-1 text-[1rem] text-ink">{t.name}</span>
                    <button className="btn-link" type="button" onClick={() => startRename(t)}>Rename</button>
                  </>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="meta">Loading…</p>}
        <form className="flex items-end gap-2" onSubmit={add}>
          <div className="min-w-0 flex-1">
            <label className="field-label" htmlFor="new-track">New track</label>
            <input
              id="new-track"
              className="field"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Track name"
            />
          </div>
          <button className="btn-primary" type="submit" disabled={busy || !name.trim()}>Add track</button>
        </form>
      </div>
    </details>
  )
}
