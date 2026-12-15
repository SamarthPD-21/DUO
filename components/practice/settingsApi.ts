import type { Failure, J, Stats } from '@/lib/types'
import { ApiError } from '@/lib/client/api'

export type SettingsPatch = Partial<Record<J, string>> & { target?: number }

/**
 * Save changed handles and the daily target in one request. The server validates every field
 * before writing, so either all of it is saved or none of it is.
 */
export async function saveSettings(patch: SettingsPatch): Promise<Stats[]> {
  const res = await fetch('/api/handles', {
    method: 'PUT',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'x-duo': '1', Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })
  const text = await res.text()
  let payload: unknown = null
  if (text) {
    try { payload = JSON.parse(text) } catch { payload = null }
  }
  const failure = payload && typeof payload === 'object' && !Array.isArray(payload) ? (payload as Failure) : null
  if (res.status === 401) {
    window.location.replace(`${window.location.origin}/login`)
    throw new ApiError(401, { error: 'unauthorized' })
  }
  if (res.status === 403 && failure?.error === 'locked') {
    window.location.reload()
    throw new ApiError(403, { error: 'locked' })
  }
  if (!res.ok) throw new ApiError(res.status, failure)
  return payload as Stats[]
}
