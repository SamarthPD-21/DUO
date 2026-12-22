import { View } from 'react-native'
import { Tabs } from 'expo-router'
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { BottomTabBarProps } from 'expo-router/tabs'
import { c, f } from '@/lib/theme'
import { Icon, type IconName } from '@/ui/Icon'
import { Press } from '@/ui/Press'
import { Txt } from '@/ui/Txt'
import { TimerBanner } from '@/ui/TimerBanner'

const ICONS: Record<string, IconName> = { index: 'today', week: 'week', practice: 'practice' }

function Tab({ focused, label, icon, onPress }: { focused: boolean; label: string; icon: IconName; onPress: () => void }) {
  const pill = useAnimatedStyle(() => ({
    opacity: withSpring(focused ? 1 : 0),
    transform: [{ scaleX: withSpring(focused ? 1 : 0.6, { damping: 15 }) }],
  }))
  return (
    <Press onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={label} style={{ flex: 1, alignItems: 'center', gap: 2, paddingVertical: 6 }}>
      <View style={{ width: 64, height: 32, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={[{ position: 'absolute', inset: 0, borderRadius: 16, backgroundColor: c.mint }, pill]} />
        <Icon name={icon} color={focused ? c.pine : c.graphite} />
      </View>
      <Txt style={{ fontSize: 12, fontFamily: focused ? f.semibold : f.regular, color: focused ? c.pine : c.graphite }}>{label}</Txt>
    </Press>
  )
}

function Bar({ state, descriptors, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets()
  return (
    <View>
      <TimerBanner />
      <View style={{ flexDirection: 'row', backgroundColor: c.sheet, borderTopWidth: 1, borderTopColor: c.rule, paddingBottom: Math.max(insets.bottom, 8), paddingTop: 6 }}>
        {state.routes.map((route, i) => (
          <Tab
            key={route.key}
            focused={state.index === i}
            label={(descriptors[route.key].options.title ?? route.name) as string}
            icon={ICONS[route.name] ?? 'today'}
            onPress={() => {
              if (state.index !== i) navigateToTab(route.key)
            }}
          />
        ))}
      </View>
    </View>
  )
}

export default function TabsLayout() {
  return (
    <Tabs tabBar={(p) => <Bar {...p} />} screenOptions={{ headerShown: false, animation: 'shift', sceneStyle: { backgroundColor: c.paper } }}>
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="week" options={{ title: 'Week' }} />
      <Tabs.Screen name="practice" options={{ title: 'Practice' }} />
    </Tabs>
  )
}
