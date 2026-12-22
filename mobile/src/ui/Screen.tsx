import type { ReactNode } from 'react'
import { RefreshControl, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { c } from '@/lib/theme'
import { Txt } from './Txt'
import { Button } from './Press'
import { errorText } from '@/lib/api'

/** Scrolling page with pull-to-refresh and a calm "couldn't refresh" line. */
export function Screen({ children, refreshing, onRefresh, error, onRetry }: {
  children: ReactNode; refreshing?: boolean; onRefresh?: () => void; error?: unknown; onRetry?: () => void
}) {
  const insets = useSafeAreaInsets()
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.paper }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 120, gap: 14 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={c.pine} colors={[c.pine]} /> : undefined}
    >
      {error ? (
        <View accessibilityLiveRegion="polite" style={{ backgroundColor: c.peach, borderRadius: 12, padding: 12, gap: 8 }}>
          <Txt>{errorText(error)} Showing the last saved data.</Txt>
          {onRetry ? <Button title="Try again" kind="ghost" color={c.clay} onPress={onRetry} /> : null}
        </View>
      ) : null}
      {children}
    </ScrollView>
  )
}

export function Loading() {
  return (
    <View style={{ flex: 1, backgroundColor: c.paper, padding: 16, paddingTop: 80, gap: 14 }}>
      {[120, 180, 240].map((h, i) => (
        <View key={i} style={{ height: h, borderRadius: 16, backgroundColor: c.tint, opacity: 1 - i * 0.25 }} />
      ))}
    </View>
  )
}
