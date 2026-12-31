export type ShortcutScope = 'global' | 'navigation'
export type ShortcutId = 'palette' | 'dashboard' | 'help' | 'clients' | 'resources' | 'projects' | 'transactions' | 'create'

// Single source for the help dialog and the palette hints. Keys: 'mod+k', 'g d', '?'.
export const SHORTCUTS: { id: ShortcutId, key: string, labelKey: string, scope: ShortcutScope }[] = [
  { id: 'palette', key: 'mod+k', labelKey: 'shortcuts.palette', scope: 'global' },
  { id: 'help', key: '?', labelKey: 'shortcuts.help', scope: 'global' },
  { id: 'dashboard', key: 'g d', labelKey: 'shortcuts.dashboard', scope: 'navigation' },
  // g c and g r do nothing outside a project context.
  { id: 'clients', key: 'g c', labelKey: 'shortcuts.clients', scope: 'navigation' },
  { id: 'resources', key: 'g r', labelKey: 'shortcuts.resources', scope: 'navigation' },
  { id: 'projects', key: 'g p', labelKey: 'shortcuts.projects', scope: 'navigation' },
  { id: 'transactions', key: 'g t', labelKey: 'personalNav.goTransactions', scope: 'navigation' },
  // Bound only on list pages, by useListShortcuts.
  { id: 'create', key: 'c', labelKey: 'shortcuts.create', scope: 'navigation' }
]

export const shortcutKey = (id: ShortcutId) => SHORTCUTS.find(s => s.id === id)!.key

// Display parts for one binding: 'mod+k' -> ['Ctrl', 'K'], 'g d' -> ['G', 'D'].
export function keyParts(key: string, isMac = false): string[] {
  return key.split(/[\s+]/).filter(Boolean).map(k => k === 'mod' ? (isMac ? '⌘' : 'Ctrl') : k.length === 1 ? k.toUpperCase() : k)
}

export const detectMac = () => typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test((navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform ?? '')

type KeyEvent = { key: string, ctrlKey: boolean, metaKey: boolean, target: EventTarget | null, shiftKey?: boolean, altKey?: boolean, repeat?: boolean, isComposing?: boolean }

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null
  if (!el?.tagName) return false
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable === true || el.getAttribute?.('contenteditable') === 'true'
}

function isActivatable(target: EventTarget | null) {
  const el = target as HTMLElement | null
  return ['BUTTON', 'A', 'SUMMARY'].includes(el?.tagName ?? '') || el?.getAttribute?.('role') === 'button'
}

export function createSequenceMatcher(bindings: Record<string, () => void>, timeoutMs = 800, isMac = false) {
  const prefixes = new Set(Object.keys(bindings).filter(b => b.includes(' ')).map(b => b.split(' ')[0]))
  let pending: { first: string, at: number } | null = null

  return (e: KeyEvent): boolean => {
    if (e.repeat || e.isComposing) return false
    if (e.key === 'Control' || e.key === 'Meta' || e.key === 'Shift' || e.key === 'Alt') return false
    // 'mod' is exactly Meta on macOS and Ctrl elsewhere; the other modifier must be off.
    const mod = isMac ? e.metaKey : e.ctrlKey
    const other = isMac ? e.ctrlKey : e.metaKey
    // Modifier combos still work inside text fields; plain keys never do.
    if (!mod && isTyping(e.target)) return false
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
    // Enter on a focused button or link keeps its native action.
    if (k === 'Enter' && isActivatable(e.target)) return false
    const isLetter = k.toLowerCase() !== k.toUpperCase()

    if (other || e.altKey || (mod && e.shiftKey)) {
      pending = null
      return false
    }
    if (mod) {
      pending = null
      const fn = bindings[`mod+${k}`]
      if (!fn) return false
      fn()
      return true
    }

    if (e.shiftKey && isLetter) {
      pending = null
      return false
    }
    const first = pending && Date.now() - pending.at <= timeoutMs ? pending.first : null
    pending = null
    const seq = first && bindings[`${first} ${k}`]
    if (seq) {
      seq()
      return true
    }
    if (prefixes.has(k)) {
      pending = { first: k, at: Date.now() }
      return true
    }
    const fn = bindings[k]
    if (!fn) return false
    fn()
    return true
  }
}
