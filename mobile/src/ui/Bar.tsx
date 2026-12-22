import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { c } from '@/lib/theme'

/** Thin progress bar that grows to its value. */
export function Bar({ value, color = c.pine, height = 6 }: { value: number; color?: string; height?: number }) {
  const w = useSharedValue(0)
  useEffect(() => {
    w.value = withTiming(Math.min(1, Math.max(0, value)), { duration: 700, easing: Easing.out(Easing.cubic) })
  }, [value, w])
  const style = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }))
  return (
    <View style={{ height, borderRadius: height, backgroundColor: c.tint, overflow: 'hidden' }}>
      <Animated.View style={[{ height, borderRadius: height, backgroundColor: color }, style]} />
    </View>
  )
}
