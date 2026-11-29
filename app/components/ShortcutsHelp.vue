<script setup lang="ts">
import { keyParts, SHORTCUTS } from '#shared/shortcuts'

const { t } = useI18n()
const { isOpen } = useShortcutsHelp()
const mac = useIsMac()
const scopes = [...new Set(SHORTCUTS.map(s => s.scope))]
const kbd = 'rounded border border-b-2 border-line-strong bg-panel px-1.5 py-0.5 text-[11px] leading-none text-muted'
</script>

<template>
  <Dialog :open="isOpen" @open-change="(v: boolean) => (isOpen = v)">
    <DialogBackdrop class="fixed inset-0 bg-bg/60" />
    <DialogContent class="fixed top-1/4 left-1/2 w-96 -translate-x-1/2 rounded-lg border border-line-strong bg-panel p-4 text-[13px] text-text shadow-lg">
      <DialogTitle class="mb-3 font-semibold">
        {{ t('shortcuts.title') }}
      </DialogTitle>
      <DialogDescription class="sr-only">
        {{ t('shortcuts.description') }}
      </DialogDescription>
      <section v-for="scope in scopes" :key="scope" class="mb-3 last:mb-0">
        <h3 class="mb-1 text-[11px] font-medium text-faint">
          {{ t(`shortcuts.scope.${scope}`) }}
        </h3>
        <div v-for="s in SHORTCUTS.filter(x => x.scope === scope)" :key="s.id" class="flex items-center justify-between py-1">
          <span class="text-muted">{{ t(s.labelKey) }}</span>
          <span class="flex gap-1"><kbd v-for="k in keyParts(s.key, mac)" :key="k" :class="kbd">{{ k }}</kbd></span>
        </div>
      </section>
    </DialogContent>
  </Dialog>
</template>
