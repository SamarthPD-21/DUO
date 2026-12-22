import * as SecureStore from 'expo-secure-store'
import type {
  Block, Checkin, Cheer, Contest, Day, Failure, FocusSession, FocusInput, Me, Ok, Page, Practice, Problem, Task, TaskInput,
  TaskResult, Week,
} from '@duo/types'

export class ApiError extends Error {
  status: number
  code: Failure['error'] | 'network'
  retryAfter?: number
  constructor(status: number, body: Partial<Failure> | null, fallback: ApiError['code'] = 'internal') {
    super(body?.error ?? fallback)
    this.status = status
    this.code = body?.error ?? fallback
    this.retryAfter = body?.retryAfter
  }
}

const SERVER_KEY = 'duo.server'
let server: string | null = null
let owner: string | null = null
let onSignedOut: (() => void) | null = null

export async function loadServer(): Promise<string | null> {
  server = (await SecureStore.getItemAsync(SERVER_KEY)) ?? process.env.EXPO_PUBLIC_DUO_URL ?? null
  return server
}
export async function saveServer(origin: string) {
  server = origin
  await SecureStore.setItemAsync(SERVER_KEY, origin)
}
export const currentServer = () => server
export const currentOwner = () => owner
export function setOwner(id: string | null) {
  owner = id
}
export function onUnauthorized(cb: (() => void) | null) {
  onSignedOut = cb
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

/**
 * Talks to the same API as the browser. The session cookie lives in the phone's native cookie
 * store; writes carry the headers the server's write guard expects from its own pages.
 */
async function request<T>(path: string, method: Method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
  if (!server) throw new ApiError(0, null, 'network')
  const headers: Record<string, string> = { 'x-duo': '1', Accept: 'application/json', Origin: server }
  if (owner) headers['x-duo-owner'] = owner
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  let res: Response
  // A dropped Tailscale link can leave a request hanging; give up after 20 s like being offline.
  const timeout = new AbortController()
  const timer = setTimeout(() => timeout.abort(), 20_000)
  const onAbort = () => timeout.abort()
  signal?.addEventListener('abort', onAbort)
  try {
    res = await fetch(server + path, {
      method,
      headers,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: timeout.signal,
    })
  } catch (err) {
    if (signal?.aborted) throw err
    throw new ApiError(0, null, 'network')
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
  const text = await res.text()
  let payload: unknown = null
  try {
    payload = text ? JSON.parse(text) : null
  } catch {
    payload = null
  }
  const failure = payload && typeof payload === 'object' ? (payload as Failure) : null
  if (!res.ok) {
    const error = new ApiError(res.status, failure)
    if (path !== '/api/login' && (res.status === 401 || error.code === 'switched' || error.code === 'locked'))
      onSignedOut?.()
    throw error
  }
  return payload as T
}

const enc = encodeURIComponent

export const api = {
  login: (password: string) => request<Me>('/api/login', 'POST', { password }),
  logout: () => request<Ok>('/api/logout', 'POST', {}),
  me: () => request<Me>('/api/me'),
  day: (date: string, signal?: AbortSignal) => request<Day>(`/api/day?date=${enc(date)}`, 'GET', undefined, signal),
  week: (from: string, signal?: AbortSignal) => request<Week>(`/api/week?from=${enc(from)}`, 'GET', undefined, signal),
  practice: (date: string, signal?: AbortSignal) =>
    request<Practice>(`/api/practice?date=${enc(date)}`, 'GET', undefined, signal),
  setIntention: (date: string, mission: string) => request<Ok>(`/api/intentions/${enc(date)}`, 'PUT', { mission }),
  createTask: (input: TaskInput) => request<Task>('/api/tasks', 'POST', input),
  updateTask: (id: number, patch: Partial<TaskInput & { done: boolean }>) =>
    request<TaskResult>(`/api/tasks/${id}`, 'PATCH', patch),
  deleteTask: (id: number) => request<Ok>(`/api/tasks/${id}`, 'DELETE'),
  createFocus: (input: FocusInput) => request<FocusSession>('/api/focus', 'POST', input),
  saveCheckin: (date: string, checkin: Checkin) => request<Checkin>(`/api/checkins/${enc(date)}`, 'PUT', checkin),
  cheers: (before?: number) => request<Page<Cheer>>(`/api/cheers${before ? `?before=${before}` : ''}`),
  sendCheer: (message: string) => request<Cheer>('/api/cheers', 'POST', { message }),
  markCheerSeen: (id: number) => request<Ok>(`/api/cheers/${id}/seen`, 'PUT', {}),
  updateBlock: (id: number, patch: { done: boolean }) => request<Block>(`/api/blocks/${id}`, 'PATCH', patch),
  reviewProblem: (id: number, action: 'done' | 'again', stage: number) =>
    request<Problem>(`/api/problems/${id}/review`, 'POST', { action, stage }),
  setContestPlan: (id: string, going: boolean) => request<Contest>(`/api/contests/${enc(id)}/plan`, 'PUT', { going }),
  sync: () => request<Ok>('/api/sync', 'POST', { force: false }),
  registerPush: (token: string) => request<Ok>('/api/push', 'PUT', { token }),
  unregisterPush: (token: string) => request<Ok>('/api/push', 'DELETE', { token }),
}

export function errorText(err: unknown): string {
  if (!(err instanceof ApiError)) return 'Something went wrong.'
  switch (err.code) {
    case 'network':
      return 'Can’t reach DUO. Check the connection (and Tailscale).'
    case 'locked':
      return 'DUO is locked after a wrong password. Try again later.'
    case 'limited':
      return 'Too many tries. Wait a moment.'
    case 'invalid':
      return 'That doesn’t look right.'
    case 'conflict':
      return 'That changed somewhere else. Refreshed.'
    case 'missing':
      return 'That’s gone now.'
    default:
      return 'Something went wrong.'
  }
}
