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
// An empty project fills nothing: lead with the two things that make it count.
// shortcut: a client who ended before this year doesn't count, fetch clients if that matters.
const firstRun = computed(() => !resources.value.length && !summary.value!.year.clients.length)
const steps = ['clients', 'resources'] as const
</script>

<template>
  <div>
    <AppHeader :page="t('common.dashboard')">
      <DashboardEditButton v-model="editing" />
    </AppHeader>
    <section v-if="firstRun" class="card mx-5 mt-5 flex flex-col gap-4 p-5">
      <div>
        <h2 class="text-section">
          {{ t('onboarding.title') }}
        </h2>
        <p class="text-muted">
          {{ t('projectOnboarding.lead') }}
        </p>
      </div>
      <ol class="grid gap-3 md:grid-cols-2">
        <li v-for="(s, i) in steps" :key="s" class="flex flex-col gap-2 rounded-lg border border-line p-4">
          <span class="grid size-7 place-items-center rounded-full bg-raise font-semibold">{{ i + 1 }}</span>
          <span class="font-medium">{{ t(`projectOnboarding.${s}.title`) }}</span>
          <span class="text-muted">{{ t(`projectOnboarding.${s}.text`) }}</span>
          <NuxtLink :to="`/p/${projectId}/${s}`" :class="['mt-auto w-fit', i ? 'btn' : 'btn-primary']">
            {{ t(`projectOnboarding.${s}.action`) }}
          </NuxtLink>
        </li>
      </ol>
    </section>
    <DashboardGrid :key="projectId" :context="`project:${projectId}`" kind="project" :editing="editing" />
  </div>
</template>
