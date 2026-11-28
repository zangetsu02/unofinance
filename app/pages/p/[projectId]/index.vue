<script setup lang="ts">
import type { Project } from '#shared/types'

const route = useRoute()
const { data: project, error } = await useFetch<Project>(() => `/api/projects/${route.params.projectId}`)
if (error.value || !project.value) {
  throw createError({ statusCode: error.value?.statusCode ?? 404, statusMessage: 'Progetto non trovato', fatal: true })
}
useCookie('uf-last-context').value = route.path
useHead({ title: () => `${project.value?.name} · UnoFinance` })
</script>

<template>
  <AppHeader :context="project!.name" page="Dashboard" />
</template>
