<script setup lang="ts">
import { ServerIcon } from '@lucide/vue'
import { isActive, monthOf, resourceCostIn } from '#shared/project-math'

const { t } = useI18n()
const data = useProjectData()
const rows = computed(() => {
  const { today } = data.value.summary
  return data.value.resources
    .filter(r => isActive(r, today))
    .map(r => ({ ...r, monthCents: resourceCostIn(r, monthOf(today)) }))
})
</script>

<template>
  <DashboardWidgetCard :title="`${t('widgets.resources')} · ${t('projectWidgets.perMonth')}`" :to="`/p/${data.projectId}/resources`" :link-label="t('projectWidgets.allResources')">
    <EmptyState v-if="!rows.length" :icon="ServerIcon" :title="t('projectWidgets.noResources')" />
    <ul v-else>
      <li v-for="r in rows" :key="r.id" class="flex items-center gap-2.5 border-t border-line px-4 py-2.5 first:border-t-0">
        <div class="min-w-0 flex-1">
          <div class="truncate">
            {{ r.name }}
          </div>
          <div v-if="r.provider" class="truncate text-meta text-muted">
            {{ r.provider }}
          </div>
        </div>
        <MoneyAmount :cents="r.monthCents" />
      </li>
    </ul>
  </DashboardWidgetCard>
</template>
