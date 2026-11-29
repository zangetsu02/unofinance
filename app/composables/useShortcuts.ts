import { createSequenceMatcher, detectMac } from '#shared/shortcuts'

export function useShortcuts(bindings: Record<string, () => void>) {
  const palette = useCommandPalette()
  const match = createSequenceMatcher(bindings, 800, detectMac())
  function onKeydown(e: KeyboardEvent) {
    if (e.defaultPrevented) return
    // A dialog owns the keyboard, except mod+k toggling the palette that is itself the open dialog.
    const dialog = document.querySelector('[role="dialog"][data-open]:not([hidden])')
    const closesPalette = palette.isOpen.value && (detectMac() ? e.metaKey : e.ctrlKey) && e.key.toLowerCase() === 'k'
    if (dialog && !closesPalette) return
    if (match(e)) e.preventDefault()
  }
  onMounted(() => window.addEventListener('keydown', onKeydown))
  onScopeDispose(() => window.removeEventListener('keydown', onKeydown))
}

// False on the server and on first render so hydration matches; true once mounted on a Mac.
export function useIsMac() {
  const mac = ref(false)
  onMounted(() => (mac.value = detectMac()))
  return mac
}
