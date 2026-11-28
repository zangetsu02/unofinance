export const THEMES = ['dark', 'light'] as const
export const ACCENTS = ['grafite', 'indaco', 'smeraldo', 'ambra'] as const
export type Theme = (typeof THEMES)[number]
export type Accent = (typeof ACCENTS)[number]

// Keep in sync with app/assets/css/tokens.css (checked by test/unit/theme-contrast.test.ts).
export const TOKENS: Record<Theme, Record<string, string>> = {
  dark: {
    'bg': '#0e0f11', 'panel': '#141518', 'raise': '#1a1b1f', 'hover': '#1f2125',
    'line': '#25272c', 'line-strong': '#33363c',
    'text': '#e6e7ea', 'muted': '#8b8f98', 'faint': '#7d818b',
    'pos': '#4cc38a', 'neg': '#e5735f', 'warn': '#e2b35a'
  },
  light: {
    'bg': '#fbfbfc', 'panel': '#ffffff', 'raise': '#f4f5f7', 'hover': '#eef0f3',
    'line': '#e6e8ec', 'line-strong': '#d6d9df',
    'text': '#18191c', 'muted': '#646a75', 'faint': '#6f7581',
    'pos': '#1f8f5a', 'neg': '#c6452e', 'warn': '#a8740f'
  }
}

export const ACCENT_TOKENS: Record<Accent, Record<Theme, { acc: string, onAcc: string }>> = {
  grafite: {
    dark: { acc: TOKENS.dark.text!, onAcc: TOKENS.dark.bg! },
    light: { acc: TOKENS.light.text!, onAcc: TOKENS.light.bg! }
  },
  indaco: {
    dark: { acc: '#6e72f0', onAcc: '#0e0f11' },
    light: { acc: '#6e72f0', onAcc: '#0e0f11' }
  },
  smeraldo: {
    dark: { acc: '#2bb38a', onAcc: '#0e0f11' },
    light: { acc: '#1f8f6a', onAcc: '#0e0f11' }
  },
  ambra: {
    dark: { acc: '#e09a2c', onAcc: '#1a1205' },
    light: { acc: '#b87410', onAcc: '#1a1205' }
  }
}

export const THEME_CHOICES = ['system', 'dark', 'light'] as const
export type ThemeChoice = (typeof THEME_CHOICES)[number]

// 'system' follows the browser; the server doesn't know it, so it renders dark.
export function resolveTheme(choice: unknown, prefersLight: boolean): Theme {
  if (choice === 'light' || choice === 'dark') return choice
  return prefersLight ? 'light' : 'dark'
}
