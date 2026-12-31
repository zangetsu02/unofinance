<script setup lang="ts">
/** The create shortcut, shown inside a page's primary "new" button. */
import { keyParts, shortcutKey } from '#shared/shortcuts'

const key = keyParts(shortcutKey('create')).join(' ')
</script>

<template>
  <kbd class="rounded border border-current/35 px-1 text-micro leading-none opacity-80">{{ key }}</kbd>
</template>
