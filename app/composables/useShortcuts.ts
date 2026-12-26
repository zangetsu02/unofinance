import { createSequenceMatcher, detectMac } from '#shared/shortcuts'

// One matcher over every mounted component's bindings, so the layout's `g c` and a list page's `c`
// see the same key sequence. Only touched in the browser (onMounted), so it is never shared across requests.
const layers: Record<string, () => void>[] = []
let match: ReturnType<typeof createSequenceMatcher> | null = null
let paletteOpen: Ref<boolean> | null = null

function onKeydown(e: KeyboardEvent) {
  if (e.defaultPrevented || !match) return
  // A dialog owns the keyboard, except mod+k toggling the palette that is itself the open dialog.
  const dialog = document.querySelector(':is([role="dialog"], [role="alertdialog"])[data-open]:not([hidden])')
  const closesPalette = paletteOpen?.value && (detectMac() ? e.metaKey : e.ctrlKey) && e.key.toLowerCase() === 'k'
  if (dialog && !closesPalette) return
  if (match(e)) e.preventDefault()
}

function rebuild() {
  // Later layers (pages) win over earlier ones on the same key.
  match = layers.length ? createSequenceMatcher(Object.assign({}, ...layers), 800, detectMac()) : null
}

/** Binds keys ('mod+k', 'g d', 'c', 'Enter', 'ArrowDown') while the calling component is mounted. Inactive while a dialog is open. */
export function useShortcuts(bindings: Record<string, () => void>) {
  paletteOpen = useCommandPalette().isOpen
  onMounted(() => {
    if (!layers.length) window.addEventListener('keydown', onKeydown)
    layers.push(bindings)
    rebuild()
  })
  onScopeDispose(() => {
    const i = layers.indexOf(bindings)
    if (i < 0) return
    layers.splice(i, 1)
    rebuild()
    if (!layers.length) window.removeEventListener('keydown', onKeydown)
  })
}

// False on the server and on first render so hydration matches; true once mounted on a Mac.
export function useIsMac() {
  const mac = ref(false)
  onMounted(() => (mac.value = detectMac()))
  return mac
}
