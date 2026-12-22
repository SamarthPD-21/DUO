import { useCallback, useEffect, useRef } from 'react'
import { AppState } from 'react-native'
import { Stack, router, usePathname } from 'expo-router'
import * as Notifications from 'expo-notifications'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { api } from '@/lib/api'
import { dataChanged } from '@/lib/live'
import { chime } from '@/lib/notify'
import { useMe } from '@/lib/session'
import { TimerProvider } from '@/lib/timer'
import { c } from '@/lib/theme'
import { useToast } from '@/ui/Toast'

const POLL_MS = 30_000

/** Notices new cheers while the app is open, and opens the right screen from a tapped notification. */
function Watcher() {
  const me = useMe()
  const toast = useToast()
  const path = usePathname()
  const pathRef = useRef(path)
  useEffect(() => {
    pathRef.current = path
  }, [path])

  const busy = useRef(false)
  const poll = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    const lastKey = `duo.lastCheer.${me.id}`
    try {
      const page = await api.cheers()
      const last = Number((await AsyncStorage.getItem(lastKey)) ?? 0)
      const fresh = page.items.filter((x) => x.toUser === me.id && !x.seen && x.id > last)
      if (!fresh.length) return
      await AsyncStorage.setItem(lastKey, String(fresh[0].id))
      dataChanged()
      if (pathRef.current === '/cheers') return
      chime()
      toast({
        tone: 'love',
        title: `${me.partner.nickname} sent you a cheer 💛`,
        body: fresh[0].message,
        onPress: () => router.push('/cheers'),
      })
    } catch {
      // Offline: try again on the next tick.
    } finally {
      busy.current = false
    }
  }, [me, toast])

  useEffect(() => {
    void poll()
    const t = setInterval(() => AppState.currentState === 'active' && void poll(), POLL_MS)
    const app = AppState.addEventListener('change', (s) => s === 'active' && void poll())
    const got = Notifications.addNotificationReceivedListener((n) => {
      if (n.request.content.data?.kind === 'cheer') void poll()
    })
    return () => {
      clearInterval(t)
      app.remove()
      got.remove()
    }
  }, [poll])

  const response = Notifications.useLastNotificationResponse()
  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return
    const data = response.notification.request.content.data ?? {}
    if (data.kind === 'cheer') router.push('/cheers')
    else if (data.kind === 'reminder' && typeof data.to === 'string') router.navigate(data.to as '/')
    void Notifications.clearLastNotificationResponseAsync()
  }, [response])

  return null
}

export default function AppLayout() {
  const me = useMe()
  return (
    <TimerProvider me={me}>
      <Watcher />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.paper } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="cheers" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="account" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      </Stack>
    </TimerProvider>
  )
}
