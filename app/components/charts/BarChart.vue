<script setup lang="ts">
/**
 * Horizontal bars, one row per item: label, bar from a shared zero baseline, amount. Values below zero draw no bar.
 * A screen-reader table carries the same values; the visual rows are hidden from assistive tech.
 */
import { formatMoney, type AppLocale } from '#shared/format'
import type { ChartBar, ChartTone } from '~/utils/charts'

const props = defineProps<{ bars: ChartBar[], caption: string }>()
const { t, locale } = useI18n()
const fill: Record<ChartTone, string> = { pos: 'fill-pos', neg: 'fill-neg', neutral: 'fill-muted' }
const max = computed(() => Math.max(1, ...props.bars.map(b => b.valueCents)))
const pct = (cents: number) => (Math.max(0, cents) / max.value) * 100
const money = (cents: number) => formatMoney(cents, locale.value as AppLocale)
</script>

<template>
  <div>
    <ul aria-hidden="true" class="flex flex-col">
      <li
        v-for="(b, i) in bars"
        :key="i"
        :title="`${b.label}: ${money(b.valueCents)}`"
        class="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 px-3.5 py-1.5 hover:bg-hover"
      >
        <span class="truncate">{{ b.label }}</span>
        <!-- The inner svg clips the bar: rounded at the value end, square at the baseline. -->
        <svg class="h-2 w-full">
          <svg v-if="pct(b.valueCents) > 0" :width="`${pct(b.valueCents)}%`" height="8">
            <rect width="100%" height="8" rx="4" :class="fill[b.tone]" />
            <rect width="4" height="8" :class="fill[b.tone]" />
          </svg>
        </svg>
        <MoneyAmount :cents="b.valueCents" class="text-right" />
      </li>
    </ul>
    <table class="sr-only">
      <caption>{{ caption }}</caption>
      <thead>
        <tr>
          <th scope="col">
            {{ t('reports.chartItem') }}
          </th>
          <th scope="col">
            {{ t('reports.chartAmount') }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(b, i) in bars" :key="i">
          <th scope="row">
            {{ b.label }}
          </th>
          <td>{{ money(b.valueCents) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
