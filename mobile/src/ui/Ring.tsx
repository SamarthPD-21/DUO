import { useEffect } from 'react'
import Svg, { Circle } from 'react-native-svg'
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated'
import { c } from '@/lib/theme'

const ACircle = Animated.createAnimatedComponent(Circle)

/** Progress ring; `progress` 0..1 eases to its new value. */
export function Ring({ progress, size = 200, stroke = 12, color = c.pine, track = c.tint, duration = 600 }: {
  progress: number; size?: number; stroke?: number; color?: string; track?: string; duration?: number
}) {
  const r = (size - stroke) / 2
  const len = 2 * Math.PI * r
  const p = useSharedValue(0)
  useEffect(() => {
    p.value = withTiming(Math.min(1, Math.max(0, progress)), { duration, easing: Easing.out(Easing.cubic) })
  }, [progress, duration, p])
  const props = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - p.value) }))
  return (
    <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
      <ACircle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none"
        strokeDasharray={`${len} ${len}`} strokeLinecap="round" animatedProps={props} />
    </Svg>
  )
}
