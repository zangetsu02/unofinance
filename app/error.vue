<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const notFound = computed(() => props.error.statusCode === 404)
useHead({ title: () => (notFound.value ? 'Pagina non trovata' : 'Errore') + ' · UnoFinance' })
</script>

<template>
  <main class="grid min-h-screen place-items-center bg-bg px-4 text-[13px] text-text">
    <div class="flex flex-col items-center gap-2 text-center">
      <p class="text-faint">
        {{ error.statusCode }}
      </p>
      <h1 class="text-base font-semibold">
        {{ notFound ? 'Pagina non trovata' : 'Qualcosa è andato storto' }}
      </h1>
      <p class="text-muted">
        {{ notFound ? 'Il contesto che cerchi non esiste o è stato rimosso.' : 'Riprova tra poco.' }}
      </p>
      <button type="button" class="mt-2 outline-none focus-visible:ring-2 focus-visible:ring-acc rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover" @click="clearError({ redirect: '/' })">
        Torna alla home
      </button>
    </div>
  </main>
</template>
