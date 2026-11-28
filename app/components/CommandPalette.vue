<script setup lang="ts">
import { SearchIcon } from '@lucide/vue'
import { keyParts, shortcutKey } from '#shared/shortcuts'

const { isOpen, close } = useCommandPalette()
const { contexts, current } = useContexts()
const { theme } = usePreferencesUi()
const newProject = useNewProjectDialog()
const help = useShortcutsHelp()

const currentTo = computed(() => contexts.value.find(c => c.id === current.value)?.to)
const dashboardKeys = keyParts(shortcutKey('dashboard'))
const helpKeys = keyParts(shortcutKey('help'))

const commands: { value: string, label: string, keys?: string[], run: () => unknown }[] = [
  { value: 'new-project', label: 'Nuovo progetto', run: newProject.open },
  { value: 'settings', label: 'Impostazioni', run: () => navigateTo('/settings') },
  { value: 'theme-light', label: 'Tema: chiaro', run: () => theme.set('light') },
  { value: 'theme-dark', label: 'Tema: scuro', run: () => theme.set('dark') },
  { value: 'theme-system', label: 'Tema: sistema', run: () => theme.set('system') },
  { value: 'help', label: 'Scorciatoie da tastiera', keys: helpKeys, run: help.open }
]

async function onAction(value: string) {
  close()
  const context = contexts.value.find(c => c.to === value)
  // Defer to the next tick so the palette has released focus before a dialog opens.
  await nextTick()
  if (context) await navigateTo(context.to)
  else commands.find(c => c.value === value)?.run()
}

const kbd = 'rounded border border-b-2 border-line-strong bg-panel px-1.5 py-0.5 text-[11px] leading-none text-muted'
const row = 'flex items-center gap-2.5 px-4 py-2 text-muted outline-none data-highlighted:bg-hover data-highlighted:text-text data-highlighted:shadow-[inset_2px_0_0_var(--color-acc)]'
const group = 'px-4 pt-2.5 pb-1 text-[11px] font-medium text-faint'
</script>

<template>
  <Dialog :open="isOpen" @open-change="(v: boolean) => (isOpen = v)">
    <DialogBackdrop class="fixed inset-0 bg-bg/60" />
    <DialogContent class="fixed top-[15vh] left-1/2 w-155 max-w-[calc(100vw-2rem)] -translate-x-1/2 overflow-hidden rounded-[10px] border border-line-strong bg-panel text-[13px] text-text shadow-lg">
      <DialogTitle class="sr-only">
        Palette comandi
      </DialogTitle>
      <Command @action="onAction">
        <div class="flex items-center gap-2 border-b border-line px-4">
          <SearchIcon aria-hidden="true" class="size-4 text-faint" />
          <CommandInput aria-label="Cerca conti, progetti, comandi" placeholder="Cerca progetti e comandi…" class="w-full bg-transparent py-3.5 text-[15px] outline-none" />
        </div>
        <CommandEmpty class="px-4 py-6 text-center text-muted">
          Nessun risultato
        </CommandEmpty>
        <CommandList class="max-h-80 overflow-auto pb-1">
          <CommandGroup>
            <CommandGroupLabel :class="group">
              Vai a
            </CommandGroupLabel>
            <CommandItem v-for="c in contexts" :key="c.id" :value="c.to" :label="`${c.label} › Dashboard`" :class="row">
              <span>{{ c.label }} › Dashboard</span>
              <span v-if="c.to === currentTo" class="ml-auto flex gap-1">
                <kbd v-for="k in dashboardKeys" :key="k" :class="kbd">{{ k }}</kbd>
              </span>
            </CommandItem>
          </CommandGroup>
          <CommandGroup>
            <CommandGroupLabel :class="group">
              Comandi
            </CommandGroupLabel>
            <CommandItem v-for="c in commands" :key="c.value" :value="c.value" :label="c.label" :class="row">
              <span>{{ c.label }}</span>
              <span v-if="c.keys" class="ml-auto flex gap-1">
                <kbd v-for="k in c.keys" :key="k" :class="kbd">{{ k }}</kbd>
              </span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
      <div class="flex gap-3.5 border-t border-line px-4 py-2 text-[11.5px] text-faint">
        <span><kbd :class="kbd">↑</kbd> <kbd :class="kbd">↓</kbd> scegli</span>
        <span><kbd :class="kbd">↵</kbd> esegui</span>
        <span><kbd :class="kbd">Esc</kbd> chiudi</span>
      </div>
    </DialogContent>
  </Dialog>
</template>
