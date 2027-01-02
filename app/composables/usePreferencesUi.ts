import { createCookieStorage, createPreference } from '@ui-sdk/core'
import { usePreference } from '@ui-sdk/vue/preferences'
import { ACCENTS, DEFAULT_ACCENT, resolveTheme, THEME_CHOICES, TOKENS } from '#shared/theme'

const MAX_AGE = 60 * 60 * 24 * 365

export function createPreferencesUi(cookie: string | null | undefined) {
  const opts = { cookie, maxAge: MAX_AGE, sameSite: 'lax' as const }
  return {
    // The attributes are applied by applyPreferencesToHead, not by <Preferences>: 'system' must become dark/light.
    theme: createPreference({ values: THEME_CHOICES, defaultValue: 'system', attribute: 'data-theme-choice', storage: createCookieStorage('uf-theme', opts) }),
    accent: createPreference({ values: ACCENTS, defaultValue: DEFAULT_ACCENT, attribute: 'data-accent', storage: createCookieStorage('uf-accent', opts) })
  }
}

// One pair per request: the storage holds that request's Cookie header.
const perApp = new WeakMap<object, ReturnType<typeof createPreferencesUi>>()

export function usePreferencesUi() {
  const app = useNuxtApp()
  let prefs = perApp.get(app)
  if (!prefs) perApp.set(app, prefs = createPreferencesUi(useRequestHeader('cookie')))
  const themeState = usePreference(prefs.theme)
  const prefersLight = useState('uf-prefers-light', () => false)
  const resolvedTheme = computed(() => resolveTheme(themeState.value.value, prefersLight.value))
  return { ...prefs, themeState, accentState: usePreference(prefs.accent), prefersLight, resolvedTheme }
}

// Call once from app.vue: puts the saved values on <html>, during SSR too.
export function applyPreferencesToHead() {
  const { accentState, themeState, prefersLight, resolvedTheme } = usePreferencesUi()
  // Synchronous on the client: the SSR payload says false, and unhead would reapply dark on hydration before onMounted.
  if (import.meta.client) prefersLight.value = matchMedia('(prefers-color-scheme: light)').matches
  onMounted(() => {
    const mq = window.matchMedia('(prefers-color-scheme: light)')
    prefersLight.value = mq.matches
    const on = (e: MediaQueryListEvent) => (prefersLight.value = e.matches)
    mq.addEventListener('change', on)
    onScopeDispose(() => mq.removeEventListener('change', on))
  })
  useHead({
    htmlAttrs: {
      'data-theme': resolvedTheme,
      'data-accent': computed(() => accentState.value.value),
      'data-theme-choice': computed(() => themeState.value.value)
    },
    // The phone's status bar matches the top bar, in the theme picked here rather than the OS one.
    meta: [{ name: 'theme-color', content: computed(() => TOKENS[resolvedTheme.value].panel) }],
    // Runs before first paint: the server can't know the OS scheme, so 'system' would flash dark on a light OS.
    script: [{
      innerHTML: `var h=document.documentElement;if(h.dataset.themeChoice==='system'&&window.matchMedia&&matchMedia('(prefers-color-scheme: light)').matches)h.dataset.theme='light'`,
      tagPosition: 'head'
    }]
  })
}
