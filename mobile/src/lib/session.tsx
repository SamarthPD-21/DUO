import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'
import * as SecureStore from 'expo-secure-store'
import type { Me } from '@duo/types'
import { api, ApiError, loadServer, onUnauthorized, setOwner } from './api'
import { cancelEverything, loadPrefs, registerPush, setReminders, setSoundOn, unregisterPush, type Prefs, type PushState, savePrefs } from './notify'
import { dateIn } from './format'

type Session = {
  ready: boolean
  me: Me | null
  server: string | null
  prefs: Prefs
  push: PushState | null
  signedIn: (me: Me) => void
  signOut: () => Promise<void>
  setPrefs: (p: Prefs) => Promise<void>
  retryPush: () => Promise<void>
  refreshMe: () => Promise<void>
}

const Ctx = createContext<Session | null>(null)
// Set when sign-out could not reach the server, so the leftover cookie never signs back in by itself.
const SIGNED_OUT = 'duo.signedOut'

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [me, setMe] = useState<Me | null>(null)
  const [server, setServer] = useState<string | null>(null)
  const [prefs, setPrefsState] = useState<Prefs>({ sound: true, reminders: true })
  const [push, setPush] = useState<PushState | null>(null)

  const adopt = useCallback((next: Me | null) => {
    setOwner(next?.id ?? null)
    setMe(next)
  }, [])

  useEffect(() => {
    onUnauthorized(() => {
      void cancelEverything()
      adopt(null)
    })
    void (async () => {
      try {
        const [origin, p, out] = await Promise.all([loadServer(), loadPrefs(), SecureStore.getItemAsync(SIGNED_OUT)])
        setServer(origin)
        setPrefsState(p)
        setSoundOn(p.sound)
        if (origin && !out) {
          try {
            adopt(await api.me())
          } catch (err) {
            // Offline at launch: stay signed out of view, the login screen says why.
            if (!(err instanceof ApiError)) adopt(null)
          }
        }
      } finally {
        setReady(true)
      }
    })()
    return () => onUnauthorized(null)
  }, [adopt])

  // Once signed in: push registration and daily reminders follow the person.
  useEffect(() => {
    if (!me) return
    // Push registration asks for permission first, so reminders are scheduled after the answer.
    let live = true
    void registerPush().then((state) => {
      if (!live) return
      setPush(state)
      return setReminders(prefs.reminders, me.partner.nickname)
    })
    return () => {
      live = false
    }
  }, [me?.id, prefs.reminders]) // eslint-disable-line react-hooks/exhaustive-deps

  const refreshMe = useCallback(async () => {
    try {
      adopt(await api.me())
    } catch {
      // A 401 already signed out through onUnauthorized; offline keeps the last state.
    }
  }, [adopt])

  // "today" moves at midnight in the planner's time zone: re-read it when the app returns, and
  // notice the date change while the app stays open.
  useEffect(() => {
    if (!me) return
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refreshMe()
    })
    const tick = setInterval(() => {
      if (AppState.currentState === 'active' && dateIn(me.timeZone) !== me.today) void refreshMe()
    }, 60_000)
    return () => {
      sub.remove()
      clearInterval(tick)
    }
  }, [me, refreshMe])

  const value = useMemo<Session>(
    () => ({
      ready,
      me,
      server,
      prefs,
      push,
      signedIn: (next) => {
        void SecureStore.deleteItemAsync(SIGNED_OUT).catch(() => {})
        void loadServer().then(setServer)
        adopt(next)
      },
      signOut: async () => {
        await SecureStore.setItemAsync(SIGNED_OUT, '1').catch(() => {})
        await unregisterPush().catch(() => {})
        await cancelEverything().catch(() => {})
        const ended = await api.logout().then(() => true, () => false)
        if (ended) await SecureStore.deleteItemAsync(SIGNED_OUT).catch(() => {})
        adopt(null)
      },
      setPrefs: async (p) => {
        setPrefsState(p)
        setSoundOn(p.sound)
        await savePrefs(p)
      },
      retryPush: async () => setPush(await registerPush()),
      refreshMe,
    }),
    [ready, me, server, prefs, push, adopt, refreshMe],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSession(): Session {
  const s = useContext(Ctx)
  if (!s) throw new Error('useSession outside SessionProvider')
  return s
}

/** Screens under the signed-in stack can rely on `me`. */
export function useMe(): Me {
  const { me } = useSession()
  if (!me) throw new Error('signed out')
  return me
}
