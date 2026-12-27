<script setup lang="ts">
import type { ProjectSummary, Resource } from '#shared/types'

const { t } = useI18n()
const { projectId, project } = await useProjectPage()
// One request each for the whole dashboard; the widgets read them through projectDataKey.
const [{ data: summary, error: summaryError }, { data: resources }] = await Promise.all([
  useFetch<ProjectSummary>(() => `/api/projects/${projectId.value}/summary`),
  useFetch<Resource[]>(() => `/api/projects/${projectId.value}/resources`, { default: () => [] })
])
if (summaryError.value || !summary.value) throw createError({ statusCode: summaryError.value?.statusCode ?? 500, fatal: true })
provide(projectDataKey, computed(() => ({ projectId: project.value.id, summary: summary.value!, resources: resources.value })))
useHead({ title: () => `${project.value?.name} · UnoFinance` })
const editing = ref(false)
</script>

<template>
  <div>
    <AppHeader :context="project!.name" :page="t('common.dashboard')">
      <DashboardEditButton v-model="editing" />
    </AppHeader>
    <DashboardGrid :key="projectId" :context="`project:${projectId}`" kind="project" :editing="editing" />
  </div>
</template>
