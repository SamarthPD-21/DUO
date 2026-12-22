import { useEffect } from 'react'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import {
  useFonts, SourceSans3_400Regular, SourceSans3_500Medium, SourceSans3_600SemiBold, SourceSans3_700Bold,
} from '@expo-google-fonts/source-sans-3'
import { SessionProvider, useSession } from '@/lib/session'
import { setupNotifications } from '@/lib/notify'
import { ToastProvider } from '@/ui/Toast'
import { c } from '@/lib/theme'

void SplashScreen.preventAutoHideAsync()
void setupNotifications()

function Root() {
  const { ready, me } = useSession()
  const [fonts, fontError] = useFonts({ SourceSans3_400Regular, SourceSans3_500Medium, SourceSans3_600SemiBold, SourceSans3_700Bold })
  const shown = ready && (fonts || !!fontError)
  useEffect(() => {
    if (shown) void SplashScreen.hideAsync()
  }, [shown])
  if (!shown) return null
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.paper }, animation: 'fade' }}>
      <Stack.Protected guard={!!me}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!me}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  )
}

export default function Layout() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <ToastProvider>
          <StatusBar style="dark" />
          <Root />
        </ToastProvider>
      </SessionProvider>
    </SafeAreaProvider>
  )
}
