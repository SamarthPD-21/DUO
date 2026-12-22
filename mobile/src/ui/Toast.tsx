import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { View } from 'react-native'
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { c, radius } from '@/lib/theme'
import { Txt } from './Txt'
import { Press } from './Press'

type Toast = { id: number; title: string; body?: string; tone: 'ok' | 'err' | 'love'; onPress?: () => void }
const Ctx = createContext<(t: Omit<Toast, 'id'>) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null)
  const seq = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const insets = useSafeAreaInsets()
  const show = useCallback((t: Omit<Toast, 'id'>) => {
    if (timer.current) clearTimeout(timer.current)
    setToast({ ...t, id: ++seq.current })
    timer.current = setTimeout(() => setToast(null), t.tone === 'love' ? 5000 : 3200)
  }, [])
  const bg = toast?.tone === 'err' ? c.clay : toast?.tone === 'love' ? c.night : c.pine
  return (
    <Ctx.Provider value={show}>
      {children}
      <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 8, left: 12, right: 12 }}>
        {toast ? (
          <Animated.View key={toast.id} entering={FadeInUp.springify().damping(16)} exiting={FadeOutUp.duration(180)}>
            <Press
              haptic={false}
              onPress={() => {
                toast.onPress?.()
                setToast(null)
              }}
              accessibilityLiveRegion="polite"
              accessibilityRole={toast.tone === 'err' ? 'alert' : 'text'}
              style={{ backgroundColor: bg, borderRadius: radius.card, padding: 14, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}
            >
              <Txt v="strong" style={{ color: c.paper }}>{toast.title}</Txt>
              {toast.body ? <Txt style={{ color: c.paper, opacity: 0.9, marginTop: 2 }} numberOfLines={3}>{toast.body}</Txt> : null}
            </Press>
          </Animated.View>
        ) : null}
      </View>
    </Ctx.Provider>
  )
}

export const useToast = () => useContext(Ctx)
