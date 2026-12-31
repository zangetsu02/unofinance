export const THEMES = ['dark', 'light'] as const
export const ACCENTS = ['blu', 'grafite', 'smeraldo', 'ambra'] as const
export type Theme = (typeof THEMES)[number]
export type Accent = (typeof ACCENTS)[number]
export const DEFAULT_ACCENT: Accent = 'blu'

// Keep in sync with app/assets/css/tokens.css (checked by test/unit/theme-contrast.test.ts).
export const TOKENS: Record<Theme, Record<string, string>> = {
  dark: {
    'bg': '#111113', 'panel': '#19191c', 'raise': '#202024', 'hover': '#26262b',
    'line': '#2a2a2f', 'line-strong': '#3a3a41',
    'text': '#ececee', 'muted': '#a3a3ab', 'faint': '#8f8f98',
    'pos': '#4cc38a', 'neg': '#f07a64', 'warn': '#e2b35a'
  },
  light: {
    'bg': '#f6f6f4', 'panel': '#ffffff', 'raise': '#f1f1ee', 'hover': '#ebebe7',
    'line': '#e7e6e2', 'line-strong': '#d3d2cd',
    'text': '#1a1a19', 'muted': '#5c5b57', 'faint': '#6a6964',
    'pos': '#1a7f4e', 'neg': '#c2412b', 'warn': '#946200'
  }
}

export const ACCENT_TOKENS: Record<Accent, Record<Theme, { acc: string, onAcc: string }>> = {
  blu: {
    dark: { acc: '#6b95ff', onAcc: '#0b1020' },
    light: { acc: '#2563eb', onAcc: '#ffffff' }
  },
  grafite: {
    dark: { acc: TOKENS.dark.text!, onAcc: TOKENS.dark.bg! },
    light: { acc: TOKENS.light.text!, onAcc: TOKENS.light.panel! }
  },
  smeraldo: {
    dark: { acc: '#2bb38a', onAcc: '#0b1210' },
    light: { acc: '#13795b', onAcc: '#ffffff' }
  },
  ambra: {
    dark: { acc: '#e09a2c', onAcc: '#1a1205' },
    light: { acc: '#b87410', onAcc: '#1a1205' }
  }
}

/** Category colours: `fg` is the text, icon and bar colour, `bg` the pill and avatar fill. */
export const CATEGORY_HUES = ['slate', 'coral', 'orange', 'amber', 'lime', 'green', 'teal', 'cyan', 'blue', 'indigo', 'pink', 'brown'] as const
export type CategoryHue = (typeof CATEGORY_HUES)[number]

export const HUE_TOKENS: Record<CategoryHue, Record<Theme, { fg: string, bg: string }>> = {
  slate: { light: { fg: '#475569', bg: '#edf0f4' }, dark: { fg: '#cbd5e1', bg: '#272c34' } },
  coral: { light: { fg: '#b42318', bg: '#fde8e4' }, dark: { fg: '#ffb4a6', bg: '#3a201c' } },
  orange: { light: { fg: '#a8430a', bg: '#fdecd9' }, dark: { fg: '#fdba74', bg: '#3a2715' } },
  amber: { light: { fg: '#855d00', bg: '#fbf0cc' }, dark: { fg: '#fcd34d', bg: '#352c12' } },
  lime: { light: { fg: '#4a7a0c', bg: '#ebf5d6' }, dark: { fg: '#bef264', bg: '#273116' } },
  green: { light: { fg: '#157a3a', bg: '#e1f3e6' }, dark: { fg: '#86efac', bg: '#18311f' } },
  teal: { light: { fg: '#0f706a', bg: '#dcf3f0' }, dark: { fg: '#5eead4', bg: '#14312e' } },
  cyan: { light: { fg: '#0b6e8a', bg: '#dcf1f7' }, dark: { fg: '#67e8f9', bg: '#142d35' } },
  blue: { light: { fg: '#1d4ed8', bg: '#e2eafd' }, dark: { fg: '#9bbafd', bg: '#1b2541' } },
  indigo: { light: { fg: '#4338ca', bg: '#e8e7fc' }, dark: { fg: '#b8b5fb', bg: '#252345' } },
  pink: { light: { fg: '#b5175a', bg: '#fbe3ee' }, dark: { fg: '#f9a8d4', bg: '#3a1b2c' } },
  brown: { light: { fg: '#83532f', bg: '#f3e8df' }, dark: { fg: '#e3bb9b', bg: '#33261d' } }
}

export const THEME_CHOICES = ['system', 'dark', 'light'] as const
export type ThemeChoice = (typeof THEME_CHOICES)[number]

// 'system' follows the browser; the server doesn't know it, so it renders dark.
export function resolveTheme(choice: unknown, prefersLight: boolean): Theme {
  if (choice === 'light' || choice === 'dark') return choice
  return prefersLight ? 'light' : 'dark'
}
