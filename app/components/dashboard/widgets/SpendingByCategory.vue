<script setup lang="ts">
import type { ChartBar } from '~/utils/charts'

const TOP = 6
const { t } = useI18n()
const data = usePersonalData()
// Top categories by spending this month; the rest fold into one neutral "other" bar.
const bars = computed<ChartBar[]>(() => {
  const rows = data.value.month.categories.filter(c => c.spendingCents !== 0)
  const top: ChartBar[] = rows.slice(0, TOP).map(c => ({ label: c.name || t('reports.uncategorized'), valueCents: c.spendingCents, tone: 'neg' }))
  if (rows.length <= TOP) return top
  return [...top, { label: t('personalWidgets.other'), valueCents: rows.slice(TOP).reduce((sum, c) => sum + c.spendingCents, 0), tone: 'neutral' }]
})
</script>

<template>
  <DashboardWidgetCard :title="t('widgets.spending-by-category')" to="/personal/reports" :link-label="t('personalWidgets.openReports')">
    <p v-if="!bars.length" class="px-3.5 py-3 text-muted">
      {{ t('reports.noSpending') }}
    </p>
    <ChartsBarChart v-else :bars="bars" :caption="t('widgets.spending-by-category')" class="py-1.5" />
  </DashboardWidgetCard>
</template>
