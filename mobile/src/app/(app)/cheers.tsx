import { useCallback, useEffect, useRef, useState } from 'react'
import { FlatList, KeyboardAvoidingView, Platform, TextInput, View } from 'react-native'
import { router } from 'expo-router'
import Animated, { FadeInUp, LinearTransition } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import * as Haptics from 'expo-haptics'
import type { Cheer, Page } from '@duo/types'
import { api, errorText } from '@/lib/api'
import { dataChanged, useLive } from '@/lib/live'
import { useMe } from '@/lib/session'
import { c, f, personColor, personTint } from '@/lib/theme'
import { timeOf } from '@/lib/format'
import { Txt } from '@/ui/Txt'
import { Press } from '@/ui/Press'
import { Icon } from '@/ui/Icon'
import { Hearts } from '@/ui/Hearts'
import { useToast } from '@/ui/Toast'

const QUICK = ['You’ve got this 💪', 'Proud of you 💛', 'Take a break, love', 'One more push!']

export default function Cheers() {
  const me = useMe()
  const insets = useSafeAreaInsets()
  const toast = useToast()
  const load = useCallback((_: AbortSignal) => api.cheers(), [])
  const { data, setData } = useLive<Page<Cheer>>(load, 'cheers')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [burst, setBurst] = useState(0)

  // Opening the conversation reads every cheer sent to you (each one tried once per visit).
  const tried = useRef(new Set<number>())
  useEffect(() => {
    const unseen = data?.items.filter((x) => x.toUser === me.id && !x.seen && !tried.current.has(x.id)) ?? []
    if (!unseen.length) return
    unseen.forEach((x) => tried.current.add(x.id))
    void Promise.all(unseen.map((x) => api.markCheerSeen(x.id).then(() => true, () => false))).then((ok) => {
      if (ok.some(Boolean)) dataChanged()
    })
  }, [data, me.id])

  async function send(message: string) {
    const m = message.trim()
    if (!m || busy) return
    setBusy(true)
    try {
      const cheer = await api.sendCheer(m)
      setData((p) => (p ? { ...p, items: [cheer, ...p.items] } : p))
      setText('')
      setBurst(Date.now())
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      dataChanged()
    } catch (err) {
      toast({ tone: 'err', title: errorText(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.paper }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: Platform.OS === 'ios' ? 16 : insets.top + 8, paddingHorizontal: 16, paddingBottom: 8, gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Txt v="h1" accessibilityRole="header">You & {me.partner.nickname}</Txt>
          <Txt v="meta">Little notes that land as a chime</Txt>
        </View>
        <Press onPress={() => router.back()} accessibilityLabel="Close" style={{ padding: 8 }}>
          <Icon name="x" color={c.graphite} />
        </Press>
      </View>
      <FlatList
        inverted
        data={data?.items ?? []}
        keyExtractor={(x) => String(x.id)}
        contentContainerStyle={{ padding: 16, gap: 8 }}
        ListEmptyComponent={data ? <Txt v="meta" style={{ textAlign: 'center', transform: [{ scaleY: -1 }] }}>No cheers yet. Send the first one.</Txt> : undefined}
        renderItem={({ item }) => {
          const mine = item.fromUser === me.id
          return (
            <Animated.View entering={FadeInUp.springify().damping(16)} layout={LinearTransition}
              style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '80%' }}>
              <View style={{ backgroundColor: mine ? personColor(me.id) : personTint(item.fromUser), borderRadius: 18, borderBottomRightRadius: mine ? 4 : 18, borderBottomLeftRadius: mine ? 18 : 4, paddingVertical: 10, paddingHorizontal: 14 }}>
                <Txt style={{ color: mine ? c.paper : c.ink }}>{item.message}</Txt>
              </View>
              <Txt v="meta" style={{ fontSize: 12, alignSelf: mine ? 'flex-end' : 'flex-start', marginTop: 2 }}>
                {timeOf(item.createdAt, me.timeZone)}{mine && item.seen ? ' · seen' : ''}
              </Txt>
            </Animated.View>
          )
        }}
      />
      <View style={{ paddingHorizontal: 12, paddingBottom: insets.bottom + 10, gap: 8, borderTopWidth: 1, borderTopColor: c.rule, paddingTop: 10, backgroundColor: c.sheet }}>
        <FlatList horizontal data={QUICK} keyExtractor={(q) => q} showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Press onPress={() => void send(item)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: c.peach }}>
              <Txt v="meta" style={{ color: c.clay, fontFamily: f.semibold }}>{item}</Txt>
            </Press>
          )} />
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
          <TextInput value={text} onChangeText={setText} placeholder={`Cheer ${me.partner.nickname}…`} placeholderTextColor={c.graphite}
            multiline maxLength={280} accessibilityLabel="Message"
            style={{ flex: 1, minHeight: 46, maxHeight: 120, borderRadius: 23, backgroundColor: c.tint, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontFamily: f.regular, fontSize: 16, color: c.ink }} />
          <Press onPress={() => void send(text)} disabled={!text.trim() || busy} accessibilityLabel="Send"
            style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: text.trim() ? c.clay : c.rule, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="send" color={c.paper} size={20} />
          </Press>
        </View>
      </View>
      <Hearts burst={burst} />
    </KeyboardAvoidingView>
  )
}
