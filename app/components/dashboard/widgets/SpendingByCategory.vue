<script setup lang="ts">
import { ChartPieIcon } from '@lucide/vue'
import type { ChartBar } from '~/utils/charts'
import type { Category } from '#shared/personal-types'

const TOP = 6
const { t } = useI18n()
const data = usePersonalData()
const { data: categories } = useFetch<Category[]>('/api/categories', { key: 'categories', default: () => [] })
const hueOf = (id: string | null) => (id ? categories.value.find(c => c.id === id)?.color : null) ?? null
// Top categories by spending this month; the rest fold into one neutral "other" bar.
const bars = computed<ChartBar[]>(() => {
  const rows = data.value.month.categories.filter(c => c.spendingCents !== 0)
  const top: ChartBar[] = rows.slice(0, TOP).map(c => ({ label: c.name || t('reports.uncategorized'), valueCents: c.spendingCents, tone: 'neg', hue: hueOf(c.categoryId) }))
  if (rows.length <= TOP) return top
  return [...top, { label: t('personalWidgets.other'), valueCents: rows.slice(TOP).reduce((sum, c) => sum + c.spendingCents, 0), tone: 'neutral' }]
})
</script>

<template>
  <DashboardWidgetCard :title="t('widgets.spending-by-category')" to="/personal/reports" :link-label="t('personalWidgets.openReports')">
    <EmptyState v-if="!bars.length" :icon="ChartPieIcon" :title="t('reports.noSpending')" :text="t('personalWidgets.noSpendingHint')" />
    <ChartsBarChart v-else :bars="bars" :caption="t('widgets.spending-by-category')" class="py-1.5" />
  </DashboardWidgetCard>
</template>
