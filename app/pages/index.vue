<script setup lang="ts">
import type { Project } from '#shared/types'

const last = useCookie<string | null>('uf-last-context').value
const projects = await useRequestFetch()<Project[]>('/api/projects').catch(() => [])
// The cookie can name a project that no longer exists: only follow it if it's still a context.
const valid = last === '/personal' || projects.some(p => last === `/p/${p.id}`)
await navigateTo(valid ? last! : '/personal', { replace: true })
</script>

<template>
  <div />
</template>
