<script setup lang="ts">
import { trendSeries } from '~/utils/charts'

const { t } = useI18n()
const data = usePersonalData()
const series = computed(() => trendSeries(data.value.trend, { income: t('reports.income'), spending: t('reports.spending') }))
</script>

<template>
  <DashboardWidgetCard :title="t('widgets.trend-6m')" to="/personal/reports" :link-label="t('personalWidgets.openReports')">
    <ChartsLineChart :series="series" :caption="t('widgets.trend-6m')" />
  </DashboardWidgetCard>
</template>
