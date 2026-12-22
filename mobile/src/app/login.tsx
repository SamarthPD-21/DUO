import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native'
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming, Easing } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import * as Haptics from 'expo-haptics'
import { api, ApiError, currentServer, saveServer, loadServer } from '@/lib/api'
import { normalizeServer } from '@/lib/format'
import { useSession } from '@/lib/session'
import { c, radius } from '@/lib/theme'
import { Txt } from '@/ui/Txt'
import { Field } from '@/ui/Field'
import { Button, Press } from '@/ui/Press'

/** The DUO mark: three tiles that breathe gently. */
function Mark() {
  const t = useSharedValue(0)
  useEffect(() => {
    t.value = withRepeat(withSequence(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 1600, easing: Easing.inOut(Easing.sin) })), -1)
  }, [t])
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -3 * t.value }] }))
  const b = useAnimatedStyle(() => ({ transform: [{ translateY: -3 * (1 - t.value) }] }))
  const tile = { height: 30, borderRadius: 8 }
  return (
    <View style={{ width: 96, height: 96, borderRadius: 26, backgroundColor: c.night, padding: 16, gap: 6 }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Animated.View style={[tile, { flex: 1, backgroundColor: c.amber }, a]} />
        <Animated.View style={[tile, { flex: 1, backgroundColor: c.pink }, b]} />
      </View>
      <View style={[tile, { backgroundColor: '#ece9e2' }]} />
    </View>
  )
}

export default function Login() {
  const { signedIn } = useSession()
  const insets = useSafeAreaInsets()
  const [server, setServer] = useState(currentServer() ?? '')
  const [editServer, setEditServer] = useState(!currentServer())
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const pw = useRef<ComponentRef<typeof TextInput>>(null)
  const shake = useSharedValue(0)
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }))

  useEffect(() => {
    void loadServer().then((s) => {
      if (s) setServer(s)
      setEditServer(!s)
    })
  }, [])

  async function submit() {
    if (!password || busy) return
    const origin = normalizeServer(server)
    if (!origin) {
      setError('Enter the DUO address, like duo.example.ts.net')
      setEditServer(true)
      return
    }
    setBusy(true)
    setError(null)
    try {
      await saveServer(origin)
      let me
      try {
        me = await api.login(password)
      } catch (err) {
        // A session left over from a sign-out that never reached the server: end it, then let the
        // password decide who signs in.
        if (!(err instanceof ApiError) || err.code !== 'conflict') throw err
        await api.logout()
        me = await api.login(password)
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      signedIn(me)
    } catch (err) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      shake.value = withSequence(withTiming(-10, { duration: 50 }), withRepeat(withTiming(10, { duration: 80 }), 4, true), withTiming(0, { duration: 50 }))
      if (err instanceof ApiError && err.code === 'locked') setError('Sign-in is paused. Try again in 15 minutes.')
      else if (err instanceof ApiError && err.code === 'network') setError('Can’t reach DUO. Is Tailscale on, and is the address right?')
      else if (err instanceof ApiError && (err.code === 'limited' || err.code === 'unavailable' || err.code === 'forbidden'))
        setError('Couldn’t sign in right now. Try again.')
      else setError('That password did not match.')
      setPassword('')
      setBusy(false)
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.paper }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, paddingTop: insets.top + 24, gap: 28 }}>
        <Animated.View entering={FadeInDown.springify().damping(16)} style={{ alignItems: 'center', gap: 16 }}>
          <Mark />
          <View style={{ alignItems: 'center' }}>
            <Txt v="big">DUO</Txt>
            <Txt v="meta">A day for two</Txt>
          </View>
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(120).springify().damping(16)}>
        <Animated.View style={[{ gap: 14, backgroundColor: c.sheet, borderRadius: radius.card, borderWidth: 1, borderColor: c.rule, padding: 18 }, shakeStyle]}>
          {editServer ? (
            <Field
              label="DUO address"
              value={server}
              onChangeText={setServer}
              placeholder="duo.your-tailnet.ts.net"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              returnKeyType="next"
              onSubmitEditing={() => pw.current?.focus()}
            />
          ) : (
            <Press onPress={() => setEditServer(true)} accessibilityLabel={`Server ${server}. Change`} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt v="meta" numberOfLines={1} style={{ flex: 1 }}>{server.replace(/^https?:\/\//, '')}</Txt>
              <Txt v="meta" style={{ color: c.pine }}>Change</Txt>
            </Press>
          )}
          <View>
            <Field
              ref={pw}
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!show}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={submit}
              style={{ paddingRight: 70 }}
            />
            <Press onPress={() => setShow((s) => !s)} accessibilityLabel={show ? 'Hide password' : 'Show password'} style={{ position: 'absolute', right: 8, bottom: 0, height: 48, justifyContent: 'center', paddingHorizontal: 8 }}>
              <Txt v="strong" style={{ color: c.pine }}>{show ? 'Hide' : 'Show'}</Txt>
            </Press>
          </View>
          <Txt v="meta">A mistake pauses new sign-ins for everyone for 15 minutes.</Txt>
          {error ? <Txt accessibilityRole="alert" style={{ color: c.clay }}>{error}</Txt> : null}
          <Button title={busy ? 'Signing in…' : 'Sign in'} busy={busy} disabled={!password} onPress={submit} />
        </Animated.View>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
