import { useEffect } from 'react'
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import * as Haptics from 'expo-haptics'
import { c } from '@/lib/theme'
import { Press } from './Press'
import { Icon } from './Icon'

/** Round checkbox that pops and fills when ticked. */
export function Check({ done, onToggle, color = c.pine, label, disabled }: {
  done: boolean; onToggle?: () => void; color?: string; label: string; disabled?: boolean
}) {
  const v = useSharedValue(done ? 1 : 0)
  const pop = useSharedValue(1)
  useEffect(() => {
    v.value = withTiming(done ? 1 : 0, { duration: 220 })
  }, [done, v])
  const box = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(v.value, [0, 1], ['transparent', color]),
    borderColor: interpolateColor(v.value, [0, 1], [c.graphite, color]),
    transform: [{ scale: pop.value }],
  }))
  const mark = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ scale: 0.6 + 0.4 * v.value }] }))
  return (
    <Press
      haptic={false}
      disabled={disabled || !onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done, disabled }}
      accessibilityLabel={label}
      hitSlop={10}
      onPress={() => {
        if (!done) {
          pop.value = withSequence(withSpring(1.25, { damping: 6, stiffness: 400 }), withSpring(1))
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
        } else void Haptics.selectionAsync()
        onToggle?.()
      }}
    >
      <Animated.View style={[{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' }, box]}>
        <Animated.View style={mark}>
          <Icon name="check" size={16} color={c.paper} />
        </Animated.View>
      </Animated.View>
    </Press>
  )
}
