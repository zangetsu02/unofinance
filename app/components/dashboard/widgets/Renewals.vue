<script setup lang="ts">
import { formatDate, type AppLocale } from '#shared/format'

const { t, locale } = useI18n()
const data = useProjectData()
const urgent = computed(() => data.value.summary.renewals.filter(r => r.status !== 'ok'))
// Nothing due within 30 days: say so, then show the later ones for context.
const rows = computed(() => (urgent.value.length ? urgent.value : data.value.summary.renewals))
</script>

<template>
  <DashboardWidgetCard :title="t('widgets.renewals')" :to="`/p/${data.projectId}/resources`" :link-label="t('projectWidgets.allResources')">
    <p v-if="!urgent.length" class="px-3.5 py-3 text-muted">
      {{ t('projectWidgets.noRenewals') }}
    </p>
    <ul v-if="rows.length">
      <li v-for="r in rows" :key="r.resourceId" class="flex items-center gap-2.5 border-t border-line px-3.5 py-2" :class="{ 'first:border-t-0': urgent.length }">
        <span class="min-w-0 flex-1 truncate">{{ r.name }}</span>
        <span v-if="r.status !== 'ok'" class="rounded border border-warn/40 bg-warn/10 px-1.5 text-[11px] text-warn">{{ t(`projectWidgets.status.${r.status}`) }}</span>
        <span class="num text-muted">{{ formatDate(r.dueOn, locale as AppLocale) }}</span>
      </li>
    </ul>
  </DashboardWidgetCard>
</template>
