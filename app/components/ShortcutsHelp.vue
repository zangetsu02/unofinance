<script setup lang="ts">
import { keyParts, SHORTCUTS } from '#shared/shortcuts'

const { t } = useI18n()
const { isOpen } = useShortcutsHelp()
const mac = useIsMac()
const scopes = [...new Set(SHORTCUTS.map(s => s.scope))]
const kbd = 'keycap'
</script>

<template>
  <Dialog presentation="auto" :open="isOpen" @open-change="(v: boolean) => (isOpen = v)">
    <DialogBackdrop class="fixed inset-0 bg-bg/60" />
    <DialogContent class="dialog top-1/4 w-96 shadow-lg">
      <DialogTitle class="mb-3 text-section">
        {{ t('shortcuts.title') }}
      </DialogTitle>
      <DialogDescription class="sr-only">
        {{ t('shortcuts.description') }}
      </DialogDescription>
      <section v-for="scope in scopes" :key="scope" class="mb-3 last:mb-0">
        <h3 class="mb-1 text-micro font-medium text-faint">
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
