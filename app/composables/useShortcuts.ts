import { createSequenceMatcher } from '#shared/shortcuts'

export function useShortcuts(bindings: Record<string, () => void>) {
  const palette = useCommandPalette()
  const match = createSequenceMatcher(bindings)
  function onKeydown(e: KeyboardEvent) {
    if (e.altKey || e.defaultPrevented) return
    // A dialog owns the keyboard, except mod+k toggling the palette that is itself the open dialog.
    const dialog = document.querySelector('[role="dialog"][aria-modal="true"]')
    const closesPalette = palette.isOpen.value && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'
    if (dialog && !closesPalette) return
    if (match(e)) e.preventDefault()
  }
  onMounted(() => window.addEventListener('keydown', onKeydown))
  onScopeDispose(() => window.removeEventListener('keydown', onKeydown))
}
