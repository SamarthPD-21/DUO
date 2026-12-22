import Svg, { Circle, Path, Rect } from 'react-native-svg'

export type IconName =
  | 'today' | 'week' | 'practice' | 'heart' | 'plus' | 'check' | 'user' | 'bell' | 'play' | 'stop'
  | 'x' | 'chevL' | 'chevR' | 'send' | 'sync' | 'trash' | 'arrowR' | 'moon'

/** Line icons drawn once here so the app needs no icon font. */
export function Icon({ name, size = 22, color = 'currentColor', fill }: { name: IconName; size?: number; color?: string; fill?: string }) {
  const p = { stroke: color, strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
      {name === 'today' && (<><Circle cx={12} cy={12} r={4} {...p} /><Path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" {...p} /></>)}
      {name === 'week' && (<><Rect x={3} y={5} width={18} height={16} rx={3} {...p} /><Path d="M3 10h18M8 3v4M16 3v4" {...p} /></>)}
      {name === 'practice' && <Path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16" {...p} />}
      {name === 'heart' && <Path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" {...p} fill={fill ?? 'none'} />}
      {name === 'plus' && <Path d="M12 5v14M5 12h14" {...p} />}
      {name === 'check' && <Path d="M5 12.5l4.5 4.5L19 7.5" {...p} strokeWidth={2.4} />}
      {name === 'user' && (<><Circle cx={12} cy={8} r={4} {...p} /><Path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" {...p} /></>)}
      {name === 'bell' && <Path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4l2-2zM10 21h4" {...p} />}
      {name === 'play' && <Path d="M8 5.5v13l10.5-6.5z" {...p} fill={color} />}
      {name === 'stop' && <Rect x={6.5} y={6.5} width={11} height={11} rx={2} {...p} fill={color} />}
      {name === 'x' && <Path d="M6 6l12 12M18 6L6 18" {...p} />}
      {name === 'chevL' && <Path d="M15 5l-7 7 7 7" {...p} />}
      {name === 'chevR' && <Path d="M9 5l7 7-7 7" {...p} />}
      {name === 'send' && <Path d="M4 12l16-8-6 16-2.5-6.5z" {...p} />}
      {name === 'sync' && <Path d="M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3M18 3v4h-4M6 21v-4h4" {...p} />}
      {name === 'trash' && <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" {...p} />}
      {name === 'arrowR' && <Path d="M4 12h15M13 6l6 6-6 6" {...p} />}
      {name === 'moon' && <Path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" {...p} />}
    </Svg>
  )
}
