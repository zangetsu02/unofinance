<script setup lang="ts">
/**
 * Monthly columns, one per series side by side, on one money axis that always includes zero.
 * The last month (the one in view) is drawn full strength and earlier months lighter, so the current figure reads first.
 * Hovering a month shows every series' value there; a screen-reader table carries the same values.
 */
import { formatMoney, formatMonth, type AppLocale } from '#shared/format'
import { niceCeil, type ChartTone, type ChartSeries } from '~/utils/charts'

const props = defineProps<{ series: ChartSeries[], caption: string }>()
const { t, locale } = useI18n()
const HEIGHT = 200
// left: room for the tick labels.
const PAD = { top: 12, bottom: 26, left: 76, right: 4 }
const fill: Record<ChartTone, string> = { pos: 'fill-pos', neg: 'fill-neg', neutral: 'fill-muted' }
const legend: Record<ChartTone, string> = { pos: 'bg-pos', neg: 'bg-neg', neutral: 'bg-muted' }

// Drawn in real pixels so text keeps its size at any width.
const box = useTemplateRef<HTMLElement>('box')
const width = ref(560)
let observer: ResizeObserver | undefined
onMounted(() => {
  observer = new ResizeObserver(([e]) => (width.value = Math.max(280, e!.contentRect.width)))
  observer.observe(box.value!)
})
onBeforeUnmount(() => observer?.disconnect())

const months = computed(() => props.series[0]?.points.map(p => p.month) ?? [])
const values = computed(() => props.series.flatMap(s => s.points.map(p => p.cents)))
const hi = computed(() => niceCeil(Math.max(0, ...values.value)))
const lo = computed(() => -niceCeil(-Math.min(0, ...values.value)))
const slot = computed(() => (width.value - PAD.left - PAD.right) / Math.max(1, months.value.length))
// Columns take 60% of a month's slot, split between the series with a 3px gap.
const GAP = 3
const barWidth = computed(() => Math.max(4, (slot.value * 0.6 - GAP * (props.series.length - 1)) / Math.max(1, props.series.length)))
const groupX = (i: number) => PAD.left + i * slot.value + (slot.value - (barWidth.value * props.series.length + GAP * (props.series.length - 1))) / 2
const y = (cents: number) => PAD.top + (hi.value === lo.value ? 1 : (hi.value - cents) / (hi.value - lo.value)) * (HEIGHT - PAD.top - PAD.bottom)
const ticks = computed(() => [...new Set([hi.value, Math.round((hi.value + lo.value) / 2), lo.value])])
const bar = (cents: number) => ({ y: Math.min(y(cents), y(0)), height: Math.max(cents === 0 ? 0 : 1, Math.abs(y(cents) - y(0))) })

const money = (cents: number) => formatMoney(cents, locale.value as AppLocale)
const monthLabel = (m: string, style: 'short' | 'long') => formatMonth(m, locale.value as AppLocale, style)
const readout = (i: number) => [monthLabel(months.value[i]!, 'long'), ...props.series.map(s => `${s.label} ${money(s.points[i]!.cents)}`)].join(' · ')
</script>

<template>
  <div>
    <ul v-if="series.length > 1" class="flex gap-4 px-4 pt-3 text-meta text-muted">
      <li v-for="s in series" :key="s.label" class="flex items-center gap-1.5">
        <span aria-hidden="true" :class="['size-2.5 rounded-sm', legend[s.tone]]" />
        {{ s.label }}
      </li>
    </ul>
    <div ref="box" class="px-4 py-3" aria-hidden="true">
      <svg :viewBox="`0 0 ${width} ${HEIGHT}`" :height="HEIGHT" class="block w-full overflow-visible text-micro">
        <g v-for="v in ticks" :key="v">
          <line :x1="PAD.left" :x2="width - PAD.right" :y1="y(v)" :y2="y(v)" stroke-width="1" :class="v === 0 ? 'stroke-line-strong' : 'stroke-line'" />
          <text :x="PAD.left - 10" :y="y(v) + 4" text-anchor="end" class="num fill-faint">{{ money(v) }}</text>
        </g>
        <g v-for="(m, i) in months" :key="m" class="group">
          <title>{{ readout(i) }}</title>
          <rect :x="PAD.left + i * slot" :y="PAD.top" :width="slot" :height="HEIGHT - PAD.top - PAD.bottom" rx="6" class="fill-hover opacity-0 group-hover:opacity-100" />
          <rect
            v-for="(s, k) in series"
            :key="s.label"
            :x="groupX(i) + k * (barWidth + GAP)"
            :y="bar(s.points[i]!.cents).y"
            :width="barWidth"
            :height="bar(s.points[i]!.cents).height"
            rx="3"
            :class="['bar-grow', fill[s.tone], i === months.length - 1 ? '' : 'opacity-45']"
            :style="{ '--i': Math.min(i, 8), transformOrigin: s.points[i]!.cents < 0 ? 'center top' : 'center bottom' }"
          />
          <text :x="PAD.left + (i + 0.5) * slot" :y="HEIGHT - 6" text-anchor="middle" :class="i === months.length - 1 ? 'fill-text font-semibold' : 'fill-faint'">{{ monthLabel(m, 'short') }}</text>
        </g>
      </svg>
    </div>
    <table class="sr-only">
      <caption>{{ caption }}</caption>
      <thead>
        <tr>
          <th scope="col">
            {{ t('reports.chartMonth') }}
          </th>
          <th v-for="s in series" :key="s.label" scope="col">
            {{ s.label }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(m, i) in months" :key="m">
          <th scope="row">
            {{ monthLabel(m, 'long') }}
          </th>
          <td v-for="s in series" :key="s.label">
            {{ money(s.points[i]!.cents) }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
