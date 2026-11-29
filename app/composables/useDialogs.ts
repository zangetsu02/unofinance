// Open state of dialogs that the palette and shortcuts can trigger from anywhere.
export const useNewProjectDialog = () => {
  const isOpen = useState('new-project-dialog-open', () => false)
  return { isOpen, open: () => { isOpen.value = true } }
}

export const useShortcutsHelp = () => {
  const isOpen = useState('shortcuts-help-open', () => false)
  return { isOpen, open: () => { isOpen.value = true } }
}
