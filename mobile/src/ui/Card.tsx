import type { ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated'
import { c, radius } from '@/lib/theme'
import { Txt } from './Txt'

export const cardStyle: ViewStyle = {
  backgroundColor: c.sheet,
  borderRadius: radius.card,
  borderWidth: 1,
  borderColor: c.rule,
  padding: 16,
  shadowColor: '#2a2a1a',
  shadowOpacity: 0.06,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 1,
}

/** A card that rises into place; `index` staggers a column of them. */
export function Card({
  children,
  index = 0,
  style,
  title,
  action,
}: {
  children: ReactNode
  index?: number
  style?: StyleProp<ViewStyle>
  title?: string
  action?: ReactNode
}) {
  return (
    <Animated.View
      entering={FadeInDown.delay(60 * index).springify().damping(18)}
      layout={LinearTransition.springify().damping(20)}
      style={[cardStyle, style]}
    >
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <Txt v="label" accessibilityRole="header">{title}</Txt>
          {action}
        </View>
      ) : null}
      {children}
    </Animated.View>
  )
}
