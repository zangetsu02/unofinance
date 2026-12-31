<script setup lang="ts">
import { ChartColumnIcon } from '@lucide/vue'
import { fromFirstMovement, trendSeries } from '~/utils/charts'

const { t } = useI18n()
const data = usePersonalData()
const points = computed(() => fromFirstMovement(data.value.trend))
const series = computed(() => trendSeries(points.value, { income: t('reports.income'), spending: t('reports.spending') }))
</script>

<template>
  <DashboardWidgetCard :title="t('widgets.trend-6m')" to="/personal/reports" :link-label="t('personalWidgets.openReports')">
    <ChartsColumnChart v-if="points.length > 1" :series="series" :caption="t('widgets.trend-6m')" />
    <EmptyState v-else :icon="ChartColumnIcon" :title="t('reports.trendSoon')" />
  </DashboardWidgetCard>
</template>
