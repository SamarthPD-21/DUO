import { useCallback, useState } from 'react'
import { Linking, View } from 'react-native'
import Animated, { FadeOut, LinearTransition } from 'react-native-reanimated'
import * as Haptics from 'expo-haptics'
import type { Contest, Problem } from '@duo/types'
import { api, ApiError, errorText } from '@/lib/api'
import { timeOf, longDate } from '@/lib/format'
import { dataChanged, useLive } from '@/lib/live'
import { useMe } from '@/lib/session'
import { c, f, personColor } from '@/lib/theme'
import { Screen, Loading } from '@/ui/Screen'
import { Card } from '@/ui/Card'
import { Txt } from '@/ui/Txt'
import { Button, Press } from '@/ui/Press'
import { Ring } from '@/ui/Ring'
import { Icon } from '@/ui/Icon'
import { useToast } from '@/ui/Toast'

const PLATFORM: Record<string, string> = { leetcode: 'LeetCode', codeforces: 'Codeforces', codechef: 'CodeChef', other: 'Other' }

export default function Practice() {
  const me = useMe()
  const toast = useToast()
  const load = useCallback((signal: AbortSignal) => api.practice(me.today, signal), [me.today])
  const { data, error, refresh, pull, refreshing, setData } = useLive(load, me.today)
  const [syncing, setSyncing] = useState(false)

  async function review(p: Problem, action: 'done' | 'again') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    const before = data
    setData((d) => d && { ...d, due: d.due.filter((x) => x.id !== p.id) })
    try {
      await api.reviewProblem(p.id, action, p.revisitStage)
      dataChanged()
    } catch (err) {
      setData(before)
      toast({ tone: 'err', title: errorText(err) })
    }
  }

  async function going(k: Contest) {
    const on = !k.going.includes(me.id)
    const before = data
    setData((d) => d && { ...d, contests: d.contests.map((x) => (x.id === k.id ? { ...x, going: on ? [...x.going, me.id] : x.going.filter((u) => u !== me.id) } : x)) })
    try {
      await api.setContestPlan(k.id, on)
      if (on) toast({ tone: 'ok', title: `You’re in for ${k.name}` })
      dataChanged()
    } catch (err) {
      setData(before)
      toast({ tone: 'err', title: errorText(err) })
    }
  }

  async function sync() {
    setSyncing(true)
    try {
      await api.sync()
      await refresh()
      toast({ tone: 'ok', title: 'Judges synced' })
    } catch (err) {
      toast({ tone: 'err', title: err instanceof ApiError && err.code === 'limited' ? 'Synced a moment ago. Try in a minute.' : errorText(err) })
    } finally {
      setSyncing(false)
    }
  }

  if (!data) return error ? <Screen error={error} onRetry={refresh}>{null}</Screen> : <Loading />
  const ids = [me.id, me.partner.id]
  return (
    <Screen refreshing={refreshing} onRefresh={pull} error={error} onRetry={refresh}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Txt v="meta">{longDate(data.date)}</Txt>
          <Txt v="title">Practice</Txt>
        </View>
        <Press onPress={sync} disabled={syncing} accessibilityLabel="Sync judges" style={{ padding: 10, opacity: syncing ? 0.4 : 1 }}>
          <Icon name="sync" color={c.pine} />
        </Press>
      </View>

      <Card index={0} title="Today’s solves">
        <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
          {ids.map((id) => {
            const m = data.members[id]
            return (
              <View key={id} style={{ alignItems: 'center', gap: 6 }} accessible accessibilityLabel={`${id === me.id ? 'You' : me.partner.nickname}: ${m.solved} of ${m.target} solved`}>
                <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                  <Ring progress={m.target ? m.solved / m.target : 0} size={110} stroke={10} color={personColor(id)} duration={900} />
                  <View style={{ position: 'absolute', alignItems: 'center' }}>
                    <Txt v="title" style={{ fontFamily: f.bold }}>{m.solved}</Txt>
                    <Txt v="meta" style={{ marginTop: -4 }}>of {m.target}</Txt>
                  </View>
                </View>
                <Txt v="strong" style={{ color: personColor(id) }}>{id === me.id ? 'You' : me.partner.nickname}</Txt>
              </View>
            )
          })}
        </View>
        {data.members[me.id].solves.length ? (
          <View style={{ marginTop: 12, gap: 4 }}>
            {data.members[me.id].solves.map((s, i) => (
              <Press key={i} haptic={false} disabled={!s.url} onPress={() => s.url && void Linking.openURL(s.url)} style={{ flexDirection: 'row', gap: 8, paddingVertical: 6 }}>
                <Txt v="meta" style={{ width: 84 }}>{PLATFORM[s.platform]}</Txt>
                <Txt style={{ flex: 1 }} numberOfLines={1}>{s.title}</Txt>
                {s.source === 'estimated' ? <Txt v="meta">est.</Txt> : null}
              </Press>
            ))}
          </View>
        ) : null}
      </Card>

      {data.due.length ? (
        <Card index={1} title={`Review · ${data.due.length} due`}>
          {data.due.map((p) => (
            <Animated.View key={p.id} exiting={FadeOut.duration(160)} layout={LinearTransition.springify()} style={{ paddingVertical: 8, gap: 8 }}>
              <Press haptic={false} disabled={!p.url} onPress={() => void Linking.openURL(p.url)}>
                <Txt v="strong">{p.title}</Txt>
                <Txt v="meta">{PLATFORM[p.platform]} · {p.difficulty} · round {p.revisitStage + 1}</Txt>
              </Press>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button style={{ flex: 1, minHeight: 40 }} kind="soft" title="Got it" onPress={() => void review(p, 'done')} />
                <Button style={{ flex: 1, minHeight: 40 }} kind="ghost" color={c.clay} title="Again" onPress={() => void review(p, 'again')} />
              </View>
            </Animated.View>
          ))}
        </Card>
      ) : null}

      <Card index={2} title="Upcoming contests">
        {data.contests.slice(0, 8).map((k) => {
          const mine = k.going.includes(me.id)
          const partner = k.going.includes(me.partner.id)
          return (
            <View key={k.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
              <Press haptic={false} style={{ flex: 1 }} onPress={() => void Linking.openURL(k.url)}>
                <Txt v="strong" numberOfLines={2}>{k.name}</Txt>
                <Txt v="meta">{PLATFORM[k.platform]} · {longDate(new Date(k.startsAt).toISOString().slice(0, 10))} {timeOf(k.startsAt, me.timeZone)}{partner ? ` · ${me.partner.nickname} is going` : ''}</Txt>
              </Press>
              <Press onPress={() => void going(k)} accessibilityRole="switch" accessibilityState={{ checked: mine }} accessibilityLabel={`Going to ${k.name}`}
                style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: mine ? c.pine : c.tint }}>
                <Txt v="meta" style={{ color: mine ? c.paper : c.ink, fontFamily: f.semibold }}>{mine ? 'Going ✓' : 'Join'}</Txt>
              </Press>
            </View>
          )
        })}
        {!data.contests.length ? <Txt v="meta">No contests in the feed right now.</Txt> : null}
      </Card>
    </Screen>
  )
}
