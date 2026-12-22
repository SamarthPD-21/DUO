import { View } from 'react-native'
import { router } from 'expo-router'
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated'
import type { Day } from '@duo/types'
import { greeting, hourIn, longDate } from '@/lib/format'
import { c, f, personColor, personTint } from '@/lib/theme'
import { Txt } from '@/ui/Txt'
import { Press } from '@/ui/Press'
import { Icon } from '@/ui/Icon'
import { Bar } from '@/ui/Bar'

export function Header({ day }: { day: Day }) {
  const hour = hourIn(day.me.timeZone)
  return (
    <Animated.View entering={FadeInDown.springify().damping(18)} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
      <View style={{ flex: 1 }}>
        <Txt v="meta">{longDate(day.date)}</Txt>
        <Txt v="title">{greeting(hour)}, {day.me.nickname}</Txt>
      </View>
      <Press onPress={() => router.push('/cheers')} accessibilityLabel={day.unread ? `Messages, ${day.unread} new` : 'Messages'}
        style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.peach, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="heart" color={c.clay} fill={day.unread ? c.rose : undefined} />
        {day.unread ? (
          <Animated.View entering={ZoomIn.springify()} style={{ position: 'absolute', top: -2, right: -2, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: c.clay, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}>
            <Txt style={{ color: c.paper, fontSize: 12, fontFamily: f.bold, lineHeight: 15 }}>{day.unread}</Txt>
          </Animated.View>
        ) : null}
      </Press>
      <Press onPress={() => router.push('/account')} accessibilityLabel="Account and notifications"
        style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: personTint(day.me.id), alignItems: 'center', justifyContent: 'center' }}>
        <Txt style={{ fontFamily: f.bold, color: personColor(day.me.id), fontSize: 17 }}>{day.me.nickname[0]}</Txt>
      </Press>
    </Animated.View>
  )
}

/** Both of you side by side: tasks, focus and solves for the day. */
export function DuoStrip({ day }: { day: Day }) {
  const ids = [day.me.id, day.me.partner.id]
  return (
    <Animated.View entering={FadeInDown.delay(40).springify().damping(18)} style={{ flexDirection: 'row', gap: 10 }}>
      {ids.map((id) => {
        const m = day.members[id]
        const name = id === day.me.id ? 'You' : day.me.partner.nickname
        const done = m.tasks.filter((t) => t.done).length
        const total = m.tasks.length
        return (
          <View key={id} style={{ flex: 1, backgroundColor: personTint(id), borderRadius: 16, padding: 14, gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Txt v="strong" style={{ color: personColor(id) }}>{name}</Txt>
              {m.checkedIn ? <Txt v="meta" accessibilityLabel="Checked in">🌙</Txt> : null}
            </View>
            <Bar value={total ? done / total : 0} color={personColor(id)} />
            <Txt v="meta" style={{ color: c.ink }}>{done}/{total} tasks · {m.focusMinutes}m</Txt>
            <Txt v="meta" style={{ color: c.ink }}>{m.solved}/{m.target} solved</Txt>
          </View>
        )
      })}
    </Animated.View>
  )
}
