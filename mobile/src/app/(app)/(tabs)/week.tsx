import { useCallback, useState } from 'react'
import { View } from 'react-native'
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated'
import type { Agenda, UserId, Who } from '@duo/types'
import { api, errorText } from '@/lib/api'
import { addDays, dayNumber, daysBetween, longDate, mondayOf, timeOf, weekday } from '@/lib/format'
import { dataChanged, useLive } from '@/lib/live'
import { useMe } from '@/lib/session'
import { c, f, personColor, personTint } from '@/lib/theme'
import { Screen, Loading } from '@/ui/Screen'
import { Card } from '@/ui/Card'
import { Txt } from '@/ui/Txt'
import { Press } from '@/ui/Press'
import { Icon } from '@/ui/Icon'
import { Check } from '@/ui/Check'
import { useToast } from '@/ui/Toast'

function whoColor(who: Who) {
  return who === 'both' ? c.night : personColor(who as UserId)
}

function Item({ time, title, sub, color, right }: { time?: string; title: string; sub?: string; color: string; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 }}>
      <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: color }} />
      <View style={{ flex: 1 }}>
        <Txt v="strong">{title}</Txt>
        {time || sub ? <Txt v="meta">{[time, sub].filter(Boolean).join(' · ')}</Txt> : null}
      </View>
      {right}
    </View>
  )
}

function DayView({ day, today, onToggle }: { day: Agenda; today: string; onToggle: (id: number, done: boolean) => void }) {
  const me = useMe()
  const names: Record<Who, string> = { [me.id]: 'You', [me.partner.id]: me.partner.nickname, both: 'Both' } as Record<Who, string>
  const empty = !day.blocks.length && !day.classes.length && !day.deadlines.length && !day.contests.length
  return (
    <Animated.View key={day.date} entering={FadeIn.duration(220)} style={{ gap: 14 }}>
      {day.classes.length || day.blocks.length ? (
        <Card title="Schedule" index={0}>
          {[
            ...day.classes.map((s) => ({ key: `c${s.id}`, start: s.start, node: (
              <Item time={`${s.start}–${s.end}`} title={s.title} sub={[s.location, names[s.who]].filter(Boolean).join(' · ')} color={whoColor(s.who)} />
            ) })),
            ...day.blocks.map((b) => ({ key: `b${b.id}`, start: b.start, node: (
              <Item time={`${b.start}–${b.end}`} title={b.title} sub={`${b.kind} · ${names[b.userId]}`} color={personColor(b.userId)}
                right={<Check done={b.done} label={b.title} color={personColor(b.userId)} disabled={b.userId !== me.id} onToggle={b.userId === me.id ? () => onToggle(b.id, !b.done) : undefined} />} />
            ) })),
          ].sort((x, y) => x.start.localeCompare(y.start)).map((x) => <View key={x.key}>{x.node}</View>)}
        </Card>
      ) : null}
      {day.deadlines.length ? (
        <Card title="Deadlines" index={1}>
          {day.deadlines.map((d) => {
            const left = daysBetween(today, d.date)
            return <Item key={d.id} title={d.title} sub={`${names[d.who]}${d.isEstimate ? ' · estimate' : ''}`} color={whoColor(d.who)}
              right={<Txt v="meta" style={{ color: left <= 3 ? c.clay : c.graphite, fontFamily: f.semibold }}>{left === 0 ? 'today' : left > 0 ? `in ${left}d` : 'passed'}</Txt>} />
          })}
        </Card>
      ) : null}
      {day.contests.length ? (
        <Card title="Contests" index={2}>
          {day.contests.map((k) => (
            <Item key={k.id} title={k.name} time={timeOf(k.startsAt, me.timeZone)} sub={k.going.length ? `Going: ${k.going.map((u) => names[u]).join(', ')}` : k.platform} color={c.amber} />
          ))}
        </Card>
      ) : null}
      {empty ? (
        <Animated.View entering={FadeInDown} style={{ alignItems: 'center', paddingVertical: 48, gap: 6 }}>
          <Txt style={{ fontSize: 40 }}>🌿</Txt>
          <Txt v="h2">A clear day</Txt>
          <Txt v="meta">Nothing scheduled for {longDate(day.date)}.</Txt>
        </Animated.View>
      ) : null}
    </Animated.View>
  )
}

export default function Week() {
  const me = useMe()
  const toast = useToast()
  const [from, setFrom] = useState(mondayOf(me.today))
  const [selected, setSelected] = useState(me.today)
  const load = useCallback((signal: AbortSignal) => api.week(from, signal), [from])
  const { data, error, refresh, pull, refreshing, setData } = useLive(load, from)

  const shift = (weeks: number) => {
    const next = addDays(from, weeks * 7)
    setFrom(next)
    setSelected(next <= me.today && me.today < addDays(next, 7) ? me.today : next)
  }

  async function toggle(id: number, done: boolean) {
    setData((w) => w && { ...w, days: w.days.map((d) => ({ ...d, blocks: d.blocks.map((b) => (b.id === id ? { ...b, done } : b)) })) })
    try {
      await api.updateBlock(id, { done })
      dataChanged()
    } catch (err) {
      setData((w) => w && { ...w, days: w.days.map((d) => ({ ...d, blocks: d.blocks.map((b) => (b.id === id ? { ...b, done: !done } : b)) })) })
      toast({ tone: 'err', title: errorText(err) })
    }
  }

  if (!data) return error ? <Screen error={error} onRetry={refresh}>{null}</Screen> : <Loading />
  const day = data.days.find((d) => d.date === selected) ?? data.days[0]
  return (
    <Screen refreshing={refreshing} onRefresh={pull} error={error} onRetry={refresh}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Txt v="meta">{longDate(from)} – {longDate(addDays(from, 6))}</Txt>
          <Txt v="title">Our week</Txt>
        </View>
        <Press onPress={() => shift(-1)} accessibilityLabel="Previous week" style={{ padding: 10 }}><Icon name="chevL" color={c.ink} /></Press>
        <Press onPress={() => shift(1)} accessibilityLabel="Next week" style={{ padding: 10 }}><Icon name="chevR" color={c.ink} /></Press>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {data.days.map((d) => {
          const on = d.date === selected
          const isToday = d.date === me.today
          const busy = d.blocks.length + d.classes.length + d.deadlines.length + d.contests.length
          return (
            <Press key={d.date} onPress={() => setSelected(d.date)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${longDate(d.date)}, ${busy} items`}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 14, backgroundColor: on ? c.night : isToday ? personTint(me.id) : c.sheet, borderWidth: 1, borderColor: on ? c.night : c.rule }}>
              <Txt style={{ fontSize: 12, color: on ? c.paper : c.graphite, fontFamily: f.semibold }}>{weekday(d.date)}</Txt>
              <Txt style={{ fontSize: 18, color: on ? c.paper : c.ink, fontFamily: f.bold }}>{dayNumber(d.date)}</Txt>
              <Animated.View layout={LinearTransition} style={{ flexDirection: 'row', gap: 2, height: 6, marginTop: 2 }}>
                {Array.from({ length: Math.min(busy, 3) }, (_, i) => <View key={i} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: on ? c.amber : c.pine }} />)}
              </Animated.View>
            </Press>
          )
        })}
      </View>
      <DayView day={day} today={me.today} onToggle={toggle} />
    </Screen>
  )
}
