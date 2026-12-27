<script setup lang="ts">
import { SearchIcon } from '@lucide/vue'
import { keyParts, shortcutKey } from '#shared/shortcuts'
import { PERSONAL_PAGES } from '#shared/personal-nav'

const { t } = useI18n()
const { isOpen, close } = useCommandPalette()
const { contexts, current } = useContexts()
const { theme } = usePreferencesUi()
const newProject = useNewProjectDialog()
const help = useShortcutsHelp()

const currentTo = computed(() => contexts.value.find(c => c.id === current.value)?.to)
const dashboardKeys = keyParts(shortcutKey('dashboard'))
const helpKeys = keyParts(shortcutKey('help'))

// Pages besides the dashboards: the current context's pages, and the projects list.
const pages = computed(() => {
  const project = contexts.value.find(c => c.id === current.value && c.id !== 'personal')
  const personal = t('common.personalFinance')
  return [
    ...(project
      ? [
          { to: `${project.to}/clients`, label: `${project.label} › ${t('nav.clients')}`, keys: keyParts(shortcutKey('clients')) },
          { to: `${project.to}/resources`, label: `${project.label} › ${t('nav.resources')}`, keys: keyParts(shortcutKey('resources')) }
        ]
      : PERSONAL_PAGES.map(p => ({ to: p.to, label: `${personal} › ${t(p.labelKey)}`, keys: p.to === '/personal/transactions' ? keyParts(shortcutKey('transactions')) : [] }))),
    { to: '/projects', label: t('nav.projects'), keys: keyParts(shortcutKey('projects')) }
  ]
})

const commands = computed<{ value: string, label: string, keys?: string[], run: () => unknown }[]>(() => [
  { value: 'new-project', label: t('common.newProject'), run: newProject.open },
  { value: 'settings', label: t('common.settings'), run: () => navigateTo('/settings') },
  { value: 'theme-light', label: t('palette.themeLight'), run: () => theme.set('light') },
  { value: 'theme-dark', label: t('palette.themeDark'), run: () => theme.set('dark') },
  { value: 'theme-system', label: t('palette.themeSystem'), run: () => theme.set('system') },
  { value: 'help', label: t('shortcuts.title'), keys: helpKeys, run: help.open }
])

async function onAction(value: string) {
  close()
  // Defer to the next tick so the palette has released focus before a dialog opens.
  await nextTick()
  // Go-to items use their path as value.
  if (value.startsWith('/')) await navigateTo(value)
  else commands.value.find(c => c.value === value)?.run()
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
        {{ t('palette.title') }}
      </DialogTitle>
      <Command @action="onAction">
        <div class="flex items-center gap-2 border-b border-line px-4">
          <SearchIcon aria-hidden="true" class="size-4 text-faint" />
          <CommandInput :aria-label="t('palette.inputLabel')" :placeholder="t('palette.placeholder')" class="w-full bg-transparent py-3.5 text-[15px] outline-none" />
        </div>
        <CommandEmpty class="px-4 py-6 text-center text-muted">
          {{ t('palette.empty') }}
        </CommandEmpty>
        <CommandList class="max-h-80 overflow-auto pb-1">
          <CommandGroup>
            <CommandGroupLabel :class="group">
              {{ t('palette.goTo') }}
            </CommandGroupLabel>
            <CommandItem v-for="c in contexts" :key="c.id" :value="c.to" :label="`${c.label} › ${t('common.dashboard')}`" :class="row">
              <span>{{ c.label }} › {{ t('common.dashboard') }}</span>
              <span v-if="c.to === currentTo" class="ml-auto flex gap-1">
                <kbd v-for="k in dashboardKeys" :key="k" :class="kbd">{{ k }}</kbd>
              </span>
            </CommandItem>
            <CommandItem v-for="p in pages" :key="p.to" :value="p.to" :label="p.label" :class="row">
              <span>{{ p.label }}</span>
              <span class="ml-auto flex gap-1">
                <kbd v-for="k in p.keys" :key="k" :class="kbd">{{ k }}</kbd>
              </span>
            </CommandItem>
          </CommandGroup>
          <CommandGroup>
            <CommandGroupLabel :class="group">
              {{ t('palette.commands') }}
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
        <span><kbd :class="kbd">↑</kbd> <kbd :class="kbd">↓</kbd> {{ t('palette.choose') }}</span>
        <span><kbd :class="kbd">↵</kbd> {{ t('palette.run') }}</span>
        <span><kbd :class="kbd">Esc</kbd> {{ t('palette.close') }}</span>
      </div>
    </DialogContent>
  </Dialog>
</template>
