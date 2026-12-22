import { useState } from 'react'
import { View } from 'react-native'
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated'
import type { Day } from '@duo/types'
import { clock, minutesLabel } from '@/lib/format'
import { c, f } from '@/lib/theme'
import { useTimer } from '@/lib/timer'
import { useNow } from '@/lib/useNow'
import { permission } from '@/lib/notify'
import { Card } from '@/ui/Card'
import { Ring } from '@/ui/Ring'
import { Txt } from '@/ui/Txt'
import { Button, Press } from '@/ui/Press'
import { Icon } from '@/ui/Icon'

const PRESETS = [15, 25, 45, 60]

export function FocusCard({ day, index }: { day: Day; index: number }) {
  const { running, finished, start, stop, discard, dismiss } = useTimer()
  const [minutes, setMinutes] = useState(25)
  const now = useNow(running ? 1000 : null)
  const mine = day.members[day.me.id]
  const isToday = day.date === day.me.today

  if (running) {
    const total = running.minutes * 60000
    const left = running.startedAt + total - now
    const isBreak = running.kind === 'break'
    return (
      <Card index={index} title={isBreak ? 'Break' : 'Focusing'} style={{ alignItems: 'stretch' }}>
        <View style={{ alignItems: 'center', justifyContent: 'center', marginVertical: 6 }}>
          <Ring progress={1 - left / total} size={220} stroke={14} color={isBreak ? c.amber : c.pine} duration={950} />
          <View style={{ position: 'absolute', alignItems: 'center' }}>
            <Txt v="big" style={{ fontVariant: ['tabular-nums'] }} accessibilityLabel={`${Math.ceil(left / 60000)} minutes left`}>{clock(left)}</Txt>
            <Txt v="meta" numberOfLines={1} style={{ maxWidth: 160 }}>{isBreak ? 'Breathe. Stretch.' : running.label || `${running.minutes} min`}</Txt>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button style={{ flex: 1 }} kind="ghost" title="Cancel" color={c.graphite} onPress={() => void discard()} />
          <Button style={{ flex: 1 }} title={isBreak ? 'End break' : 'Finish now'} icon={<Icon name="stop" size={14} color={c.paper} />} onPress={() => void stop()} />
        </View>
        <Txt v="meta" style={{ textAlign: 'center', marginTop: 8 }}>A chime rings when time’s up, even with the phone locked.</Txt>
      </Card>
    )
  }

  if (finished && Date.now() - finished.at < 10 * 60000) {
    return (
      <Card index={index} title="Nice work">
        <Animated.View entering={ZoomIn.springify().damping(12)} style={{ alignItems: 'center', gap: 6, paddingVertical: 8 }}>
          <Txt v="title">{finished.kind === 'focus' ? `${minutesLabel(finished.minutes)} focused 🎉` : 'Break done'}</Txt>
          {finished.kind === 'focus' ? <Txt v="meta">Saved to today. {day.me.partner.nickname} will see it.</Txt> : null}
        </Animated.View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          {finished.kind === 'focus' ? (
            <Button style={{ flex: 1 }} kind="soft" color={c.pine} title="5 min break" onPress={() => void start({ minutes: 5, kind: 'break' })} />
          ) : (
            <Button style={{ flex: 1 }} title={`Focus ${minutes}m`} onPress={() => void start({ minutes })} />
          )}
          <Button style={{ flex: 1 }} kind="ghost" title="Done" color={c.graphite} onPress={dismiss} />
        </View>
      </Card>
    )
  }

  return (
    <Card index={index} title={`Focus · ${minutesLabel(mine.focusMinutes)} today`}>
      <Animated.View entering={FadeIn} exiting={FadeOut} style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="radiogroup">
          {PRESETS.map((m) => {
            const on = m === minutes
            return (
              <Press key={m} onPress={() => setMinutes(m)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${m} minutes`}
                style={{ flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center', backgroundColor: on ? c.night : c.tint }}>
                <Txt style={{ fontFamily: f.semibold, color: on ? c.paper : c.ink }}>{m}m</Txt>
              </Press>
            )
          })}
        </View>
        <Button
          title={`Start ${minutes} minutes`}
          disabled={!isToday}
          icon={<Icon name="play" size={14} color={c.paper} />}
          onPress={async () => {
            await permission(true)
            await start({ minutes })
          }}
        />
        <Txt v="meta">Tip: tap a task to focus on it.</Txt>
      </Animated.View>
    </Card>
  )
}
