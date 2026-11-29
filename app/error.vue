<script setup lang="ts">
import type { NuxtError } from '#app'

const { t } = useI18n()
const { locale } = useI18n()
useHead({ htmlAttrs: { lang: locale } })
const props = defineProps<{ error: NuxtError }>()
const notFound = computed(() => props.error.statusCode === 404)
useHead({ title: () => (notFound.value ? t('error.notFoundTitle') : t('error.pageTitle')) + ' · UnoFinance' })
</script>

<template>
  <main class="grid min-h-screen place-items-center bg-bg px-4 text-[13px] text-text">
    <div class="flex flex-col items-center gap-2 text-center">
      <p class="text-faint">
        {{ error.statusCode }}
      </p>
      <h1 class="text-base font-semibold">
        {{ notFound ? t('error.notFoundTitle') : t('error.genericTitle') }}
      </h1>
      <p class="text-muted">
        {{ notFound ? t('error.notFoundText') : t('error.genericText') }}
      </p>
      <button type="button" class="mt-2 outline-none focus-visible:ring-2 focus-visible:ring-acc rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover" @click="clearError({ redirect: '/' })">
        {{ t('error.home') }}
      </button>
    </div>
  </main>
</template>
