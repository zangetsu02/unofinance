<script setup lang="ts">
import type { Project } from '#shared/types'

const route = useRoute()
const { t } = useI18n()
const { data: project, error } = await useFetch<Project>(() => `/api/projects/${route.params.projectId}`)
if (error.value || !project.value) {
  const statusCode = error.value?.statusCode ?? 404
  throw createError({ statusCode, ...(statusCode === 404 && { statusMessage: t('error.projectNotFound') }), fatal: true })
}
useLastContext().value = route.path
useHead({ title: () => `${project.value?.name} · UnoFinance` })
const editing = ref(false)
</script>

<template>
  <div>
    <AppHeader :context="project!.name" :page="t('common.dashboard')">
      <DashboardEditButton v-model="editing" />
    </AppHeader>
    <DashboardGrid :key="route.params.projectId as string" :context="`project:${route.params.projectId}`" kind="project" :editing="editing" />
  </div>
</template>
