import { Text, type TextProps } from 'react-native'
import { c, f } from '@/lib/theme'

type Variant = 'title' | 'h1' | 'h2' | 'body' | 'strong' | 'meta' | 'label' | 'big'
const styles: Record<Variant, object> = {
  big: { fontFamily: f.bold, fontSize: 44, lineHeight: 48, color: c.ink, letterSpacing: -1 },
  title: { fontFamily: f.bold, fontSize: 30, lineHeight: 36, color: c.ink, letterSpacing: -0.5 },
  h1: { fontFamily: f.semibold, fontSize: 22, lineHeight: 28, color: c.ink },
  h2: { fontFamily: f.semibold, fontSize: 17, lineHeight: 22, color: c.ink },
  body: { fontFamily: f.regular, fontSize: 16, lineHeight: 22, color: c.ink },
  strong: { fontFamily: f.semibold, fontSize: 16, lineHeight: 22, color: c.ink },
  meta: { fontFamily: f.regular, fontSize: 14, lineHeight: 19, color: c.graphite },
  label: { fontFamily: f.semibold, fontSize: 12, lineHeight: 16, color: c.graphite, letterSpacing: 0.8, textTransform: 'uppercase' },
}

export function Txt({ v = 'body', style, ...rest }: TextProps & { v?: Variant }) {
  return <Text maxFontSizeMultiplier={1.6} {...rest} style={[styles[v], style]} />
}
