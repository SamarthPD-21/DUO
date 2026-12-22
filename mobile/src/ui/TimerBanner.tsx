import { View } from 'react-native'
import { usePathname, router } from 'expo-router'
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated'
import { c } from '@/lib/theme'
import { clock } from '@/lib/format'
import { useTimer } from '@/lib/timer'
import { useNow } from '@/lib/useNow'
import { Txt } from './Txt'
import { Press } from './Press'
import { Icon } from './Icon'

/** On other tabs, a running timer stays in view just above the tab bar. */
export function TimerBanner() {
  const { running, stop } = useTimer()
  const path = usePathname()
  const now = useNow(running ? 1000 : null)
  if (!running || path === '/') return null
  const left = running.startedAt + running.minutes * 60000 - now
  return (
    <Animated.View entering={FadeInDown.springify()} exiting={FadeOutDown} style={{ paddingHorizontal: 12, paddingBottom: 8 }}>
      <Press onPress={() => router.navigate('/')} accessibilityLabel={`Timer ${clock(left)} left. Open Today`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: running.kind === 'focus' ? c.night : c.pine, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 14 }}>
        <Txt v="h2" style={{ color: c.paper, fontVariant: ['tabular-nums'] }}>{clock(left)}</Txt>
        <Txt v="meta" numberOfLines={1} style={{ color: c.paper, flex: 1, opacity: 0.85 }}>
          {running.kind === 'break' ? 'Break' : running.label || 'Focus'}
        </Txt>
        <View>
          <Press onPress={() => void stop()} accessibilityLabel="Stop timer" style={{ padding: 4 }}>
            <Icon name="stop" size={18} color={c.paper} />
          </Press>
        </View>
      </Press>
    </Animated.View>
  )
}
