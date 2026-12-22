import type { UserId } from '@duo/types'

/** Same palette as the web app (app/globals.css). */
export const c = {
  paper: '#FAF8F1',
  ink: '#232C28',
  graphite: '#52605A',
  rule: '#DADDD4',
  pine: '#206149',
  clay: '#963F30',
  rose: '#D9787A',
  mint: '#E4F1E8',
  peach: '#FBE7DD',
  butter: '#F8E5AC',
  sheet: '#FFFDF8',
  tint: '#F0EEE7',
  night: '#12151f',
  amber: '#f4b23e',
  pink: '#f2668b',
}

export const personColor = (u: UserId) => (u === 'samu' ? c.pine : c.clay)
export const personTint = (u: UserId) => (u === 'samu' ? c.mint : c.peach)

export const f = {
  regular: 'SourceSans3_400Regular',
  medium: 'SourceSans3_500Medium',
  semibold: 'SourceSans3_600SemiBold',
  bold: 'SourceSans3_700Bold',
}

export const radius = { card: 16, action: 12, input: 8, pill: 999 }
export const space = (n: number) => n * 4
