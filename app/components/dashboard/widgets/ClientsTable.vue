<script setup lang="ts">
import { UsersIcon } from '@lucide/vue'
const { t } = useI18n()
const data = useProjectData()
const rows = computed(() => [...data.value.summary.year.clients].sort((a, b) => b.totalCents - a.totalCents))
</script>

<template>
  <DashboardWidgetCard :title="t('widgets.clients-table')" :to="`/p/${data.projectId}/clients`" :link-label="t('projectWidgets.allClients')">
    <EmptyState v-if="!rows.length" :icon="UsersIcon" :title="t('projectWidgets.noClients')" />
    <!-- Four money columns do not fit a phone: the table scrolls inside the card instead of widening the page. -->
    <div v-else class="overflow-x-auto">
      <table class="w-full border-collapse">
      <thead>
        <tr class="text-left text-meta whitespace-nowrap text-faint">
          <th class="px-4 py-1.5 font-medium">
            {{ t('projectWidgets.client') }}
          </th>
          <th class="px-4 py-1.5 text-right font-medium">
            {{ t('projectWidgets.oneOff') }}
          </th>
          <th class="px-4 py-1.5 text-right font-medium">
            {{ t('projectWidgets.fees') }}
          </th>
          <th class="px-4 py-1.5 text-right font-medium">
            {{ data.summary.year.year }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="c in rows" :key="c.clientId" class="border-t border-line">
          <td class="px-4 py-2">
            {{ c.name }}
          </td>
          <td class="px-4 py-2 text-right">
            <MoneyAmount :cents="c.oneOffCents" />
          </td>
          <td class="px-4 py-2 text-right">
            <MoneyAmount :cents="c.feesCents" />
          </td>
          <td class="px-4 py-2 text-right font-semibold">
            <MoneyAmount :cents="c.totalCents" />
          </td>
        </tr>
      </tbody>
      </table>
    </div>
  </DashboardWidgetCard>
</template>
