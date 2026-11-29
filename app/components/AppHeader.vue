<script setup lang="ts">
defineProps<{ context: string, page: string }>()
const { t } = useI18n()
</script>

<template>
  <header class="sticky top-0 z-5 flex h-11 items-center gap-2.5 border-b border-line bg-bg/90 px-5 backdrop-blur">
    <nav :aria-label="t('nav.breadcrumb')">
      <ol class="flex items-center gap-1 text-muted">
        <li>{{ context }} ›</li>
        <li aria-current="page">
          <h1 class="font-semibold text-text">
            {{ page }}
          </h1>
        </li>
      </ol>
    </nav>
    <slot />
  </header>
</template>
