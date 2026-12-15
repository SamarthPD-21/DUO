export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ')
}

export function displayName(userId: 'samu' | 'sansu'): string {
  return userId === 'samu' ? 'Samu' : 'Sansu'
}

export function whoLabel(who: 'samu' | 'sansu' | 'both', me: 'samu' | 'sansu'): string {
  if (who === 'both') return 'Both'
  return who === me ? 'You' : displayName(who)
}
