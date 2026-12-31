<script setup lang="ts">
/**
 * Horizontal bars, one row per item: label, bar from a shared zero baseline, amount. Values below zero draw no bar.
 * A bar with a `hue` takes its category colour; the others use their tone.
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
        v-for="(b, index) in bars"
        :key="b.label"
        :title="`${b.label}: ${money(b.valueCents)}`"
        class="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 px-4 py-2 hover:bg-hover"
      >
        <span class="flex min-w-0 items-center gap-2">
          <span v-if="b.hue" :data-hue="b.hue" class="size-2.5 shrink-0 rounded-sm bg-(--hue-fg)" />
          <span class="truncate">{{ b.label }}</span>
        </span>
        <!-- The inner svg clips the bar: rounded at the value end, square at the baseline. -->
        <svg class="h-2 w-full">
          <svg v-if="pct(b.valueCents) > 0" :width="`${pct(b.valueCents)}%`" height="8" :data-hue="b.hue ?? undefined">
            <g class="bar-grow" :style="{ '--i': Math.min(index, 8), '--grow-from': '0 1', transformOrigin: 'left center' }">
              <rect width="100%" height="8" rx="4" :class="b.hue ? 'fill-(--hue-fg)' : fill[b.tone]" />
              <rect width="4" height="8" :class="b.hue ? 'fill-(--hue-fg)' : fill[b.tone]" />
            </g>
          </svg>
        </svg>
        <MoneyAmount :cents="b.valueCents" class="text-right font-medium" />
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
        <tr v-for="b in bars" :key="b.label">
          <th scope="row">
            {{ b.label }}
          </th>
          <td>{{ money(b.valueCents) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
