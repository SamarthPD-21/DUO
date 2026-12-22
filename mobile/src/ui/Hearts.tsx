import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, useReducedMotion } from 'react-native-reanimated'
import { c } from '@/lib/theme'
import { Icon } from './Icon'

function Heart({ i, color }: { i: number; color: string }) {
  const t = useSharedValue(0)
  const x = (i % 2 ? 1 : -1) * (12 + ((i * 37) % 60))
  useEffect(() => {
    t.value = withDelay(i * 70, withTiming(1, { duration: 1300, easing: Easing.out(Easing.quad) }))
  }, [i, t])
  const style = useAnimatedStyle(() => ({
    opacity: t.value < 0.7 ? 1 : 1 - (t.value - 0.7) / 0.3,
    transform: [
      { translateY: -180 * t.value },
      { translateX: x * t.value },
      { scale: 0.5 + t.value * 0.8 },
      { rotate: `${x / 3}deg` },
    ],
  }))
  return (
    <Animated.View style={[{ position: 'absolute', bottom: 0 }, style]}>
      <Icon name="heart" size={22 + (i % 3) * 6} color={color} fill={color} />
    </Animated.View>
  )
}

/** A short float of hearts, keyed by `burst` so each new value plays again. */
export function Hearts({ burst, colors = [c.rose, c.pink, c.amber] }: { burst: number; colors?: string[] }) {
  const reduced = useReducedMotion()
  if (!burst || reduced) return null
  return (
    <View key={burst} pointerEvents="none" style={{ position: 'absolute', bottom: 80, left: 0, right: 0, alignItems: 'center' }}>
      {Array.from({ length: 9 }, (_, i) => (
        <Heart key={i} i={i} color={colors[i % colors.length]} />
      ))}
    </View>
  )
}
