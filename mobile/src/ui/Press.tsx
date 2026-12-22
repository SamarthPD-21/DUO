import { Pressable, type PressableProps, type StyleProp, type ViewStyle, ActivityIndicator, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import * as Haptics from 'expo-haptics'
import { c, f, radius } from '@/lib/theme'
import { Txt } from './Txt'

const APress = Animated.createAnimatedComponent(Pressable)

/** A pressable that dips slightly under the finger, with an optional light tap. */
export function Press({
  style,
  haptic = true,
  scaleTo = 0.96,
  onPress,
  ...rest
}: PressableProps & { style?: StyleProp<ViewStyle>; haptic?: boolean; scaleTo?: number }) {
  const s = useSharedValue(1)
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }))
  return (
    <APress
      accessibilityRole="button"
      hitSlop={6}
      {...rest}
      onPressIn={(e) => {
        s.value = withSpring(scaleTo, { damping: 20, stiffness: 400 })
        rest.onPressIn?.(e)
      }}
      onPressOut={(e) => {
        s.value = withSpring(1, { damping: 14, stiffness: 300 })
        rest.onPressOut?.(e)
      }}
      onPress={(e) => {
        if (haptic) void Haptics.selectionAsync()
        onPress?.(e)
      }}
      style={[style, anim]}
    />
  )
}

type ButtonKind = 'primary' | 'ghost' | 'soft' | 'danger'
export function Button({
  title,
  kind = 'primary',
  busy,
  disabled,
  onPress,
  icon,
  style,
  color = c.pine,
}: {
  title: string
  kind?: ButtonKind
  busy?: boolean
  disabled?: boolean
  onPress?: () => void
  icon?: React.ReactNode
  style?: StyleProp<ViewStyle>
  color?: string
}) {
  const bg = kind === 'primary' ? color : kind === 'soft' ? c.tint : kind === 'danger' ? c.clay : 'transparent'
  const fg = kind === 'primary' || kind === 'danger' ? c.paper : color
  return (
    <Press
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || busy, busy }}
      style={[
        {
          minHeight: 48,
          paddingHorizontal: 18,
          borderRadius: radius.action,
          backgroundColor: bg,
          borderWidth: kind === 'ghost' ? 1 : 0,
          borderColor: c.rule,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 8,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={fg} /> : icon ? <View>{icon}</View> : null}
      <Txt style={{ color: fg, fontFamily: f.semibold }}>{title}</Txt>
    </Press>
  )
}
