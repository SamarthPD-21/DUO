import { useEffect, useState } from 'react'
import { Alert, Linking, ScrollView, Switch, View } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useSession, useMe } from '@/lib/session'
import { chime, exactAlarms, permission, testNotification } from '@/lib/notify'
import { c, f, personColor, personTint } from '@/lib/theme'
import { Txt } from '@/ui/Txt'
import { Card } from '@/ui/Card'
import { Button, Press } from '@/ui/Press'
import { Icon } from '@/ui/Icon'
import { useToast } from '@/ui/Toast'

const PUSH_TEXT: Record<string, string> = {
  on: 'On — cheers ring this phone even when DUO is closed.',
  'no-permission': 'Notifications are off for DUO. Turn them on in Settings.',
  'not-a-device': 'Push needs a real phone (this is a simulator).',
  'needs-build': 'Cheers ring while DUO is open. For cheers when it’s closed, install the DUO build (not Expo Go).',
  failed: 'Couldn’t register for push. Try again.',
}

function Row({ title, detail, value, onChange }: { title: string; detail: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
      <View style={{ flex: 1 }}>
        <Txt v="strong">{title}</Txt>
        <Txt v="meta">{detail}</Txt>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: c.pine, false: c.rule }} thumbColor={c.paper} accessibilityLabel={title} />
    </View>
  )
}

export default function Account() {
  const me = useMe()
  const { server, prefs, setPrefs, push, retryPush, signOut } = useSession()
  const insets = useSafeAreaInsets()
  const toast = useToast()
  const [allowed, setAllowed] = useState<boolean | null>(null)
  const [exact, setExact] = useState(true)
  useEffect(() => {
    void permission(false).then(setAllowed)
    void exactAlarms(false).then(setExact)
  }, [push])

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.paper }} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
        <Press onPress={() => router.back()} accessibilityLabel="Close" style={{ padding: 8 }}>
          <Icon name="x" color={c.graphite} />
        </Press>
      </View>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: personTint(me.id), alignItems: 'center', justifyContent: 'center' }}>
          <Txt style={{ fontFamily: f.bold, fontSize: 36, color: personColor(me.id) }}>{me.nickname[0]}</Txt>
        </View>
        <Txt v="title">{me.name}</Txt>
        <Txt v="meta">Planning with {me.partner.name} · {server?.replace(/^https?:\/\//, '')}</Txt>
      </View>

      <Card title="Notifications & chimes">
        {allowed === false ? (
          <View style={{ gap: 8, marginBottom: 8 }}>
            <Txt>Notifications are off, so timers and cheers can’t ring when DUO is closed.</Txt>
            <Button title="Turn on notifications" onPress={async () => {
              const ok = await permission(true)
              if (!ok) void Linking.openSettings()
              await retryPush()
            }} />
          </View>
        ) : null}
        {allowed !== false && !exact ? (
          <View style={{ gap: 8, marginBottom: 8 }}>
            <Txt>Android may ring the focus timer a few minutes late unless DUO can set exact alarms.</Txt>
            <Button title="Allow exact alarms" onPress={async () => setExact(await exactAlarms(true))} />
          </View>
        ) : null}
        <Row title="Chime sounds" detail="Timer end, new cheers, task streaks" value={prefs.sound} onChange={(v) => void setPrefs({ ...prefs, sound: v })} />
        <Row title="Daily reminders" detail="09:00 intention · 21:00 check-in" value={prefs.reminders} onChange={(v) => void setPrefs({ ...prefs, reminders: v })} />
        <Txt v="meta" style={{ marginTop: 6 }}>Partner cheers: {PUSH_TEXT[push ?? ''] ?? 'Checking…'}</Txt>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <Button style={{ flex: 1 }} kind="soft" title="Play chime" onPress={chime} />
          <Button style={{ flex: 1 }} kind="soft" title="Test in 3 s" onPress={async () => {
            const ok = await testNotification()
            toast(ok ? { tone: 'ok', title: 'Lock the phone — it rings in 3 seconds' } : { tone: 'err', title: 'Notifications are off' })
          }} />
        </View>
      </Card>

      <Card title="More">
        <Txt v="meta">Goals, notes, classes, deadlines and problem logging live on the web for now.</Txt>
        {server ? <Button style={{ marginTop: 10 }} kind="ghost" title="Open DUO on the web" onPress={() => void Linking.openURL(server)} /> : null}
      </Card>

      <Button kind="danger" title="Sign out" onPress={() =>
        Alert.alert('Sign out?', 'Timers and cheers stop ringing on this phone.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
        ])} />
    </ScrollView>
  )
}
