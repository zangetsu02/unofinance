<script setup lang="ts">
/**
 * Monthly lines on one money axis that always includes zero. Series share their months; the first series marks its
 * points with circles, the next with squares, so the lines tell apart without colour too.
 * Hovering a month shows every series' value there; a screen-reader table carries the same values.
 */
import { formatMoney, formatMonth, type AppLocale } from '#shared/format'
import { niceCeil, type ChartTone, type LineSeries } from '~/utils/charts'

const props = defineProps<{ series: LineSeries[], caption: string }>()
const { t, locale } = useI18n()
const HEIGHT = 180
// left: room for the tick labels; side: room for the end markers.
const PAD = { top: 10, bottom: 24, left: 84, side: 16 }
const stroke: Record<ChartTone, string> = { pos: 'stroke-pos', neg: 'stroke-neg', neutral: 'stroke-muted' }
const fill: Record<ChartTone, string> = { pos: 'fill-pos', neg: 'fill-neg', neutral: 'fill-muted' }

// Drawn in real pixels so text and markers keep their size at any width.
const box = useTemplateRef<HTMLElement>('box')
const width = ref(560)
let observer: ResizeObserver | undefined
onMounted(() => {
  observer = new ResizeObserver(([e]) => (width.value = Math.max(320, e!.contentRect.width)))
  observer.observe(box.value!)
})
onBeforeUnmount(() => observer?.disconnect())

const months = computed(() => props.series[0]?.points.map(p => p.month) ?? [])
const values = computed(() => props.series.flatMap(s => s.points.map(p => p.cents)))
const hi = computed(() => niceCeil(Math.max(0, ...values.value)))
const lo = computed(() => -niceCeil(-Math.min(0, ...values.value)))
const step = computed(() => (width.value - PAD.left - 2 * PAD.side) / Math.max(1, months.value.length - 1))
const x = (i: number) => PAD.left + PAD.side + i * step.value
const y = (cents: number) => PAD.top + (hi.value === lo.value ? 1 : (hi.value - cents) / (hi.value - lo.value)) * (HEIGHT - PAD.top - PAD.bottom)
const ticks = computed(() => [...new Set([hi.value, Math.round((hi.value + lo.value) / 2), lo.value])])
const path = (s: LineSeries) => s.points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.cents)}`).join(' ')

const money = (cents: number) => formatMoney(cents, locale.value as AppLocale)
const monthLabel = (m: string, style: 'short' | 'long') => formatMonth(m, locale.value as AppLocale, style)
const readout = (i: number) => [monthLabel(months.value[i]!, 'long'), ...props.series.map(s => `${s.label} ${money(s.points[i]!.cents)}`)].join(' · ')
</script>

<template>
  <div>
    <ul v-if="series.length > 1" class="flex gap-4 px-3.5 pt-2.5 text-xs text-muted">
      <li v-for="(s, k) in series" :key="s.label" class="flex items-center gap-1.5">
        <svg width="18" height="10" aria-hidden="true">
          <line x1="1" y1="5" x2="17" y2="5" stroke-width="2" :class="stroke[s.tone]" />
          <circle v-if="k === 0" cx="9" cy="5" r="3" :class="fill[s.tone]" />
          <rect v-else x="6" y="2" width="6" height="6" :class="fill[s.tone]" />
        </svg>
        {{ s.label }}
      </li>
    </ul>
    <div ref="box" class="px-3.5 py-2" aria-hidden="true">
      <svg :viewBox="`0 0 ${width} ${HEIGHT}`" :height="HEIGHT" class="block w-full overflow-visible text-[11px]">
        <g v-for="v in ticks" :key="v">
          <line :x1="PAD.left" :x2="width" :y1="y(v)" :y2="y(v)" stroke-width="1" class="stroke-line" />
          <text :x="PAD.left - 8" :y="y(v) + 4" text-anchor="end" class="num fill-faint">{{ money(v) }}</text>
        </g>
        <text v-for="(m, i) in months" :key="m" :x="x(i)" :y="HEIGHT - 6" text-anchor="middle" class="fill-faint">{{ monthLabel(m, 'short') }}</text>
        <g v-for="(m, i) in months" :key="m" class="group">
          <title>{{ readout(i) }}</title>
          <rect :x="x(i) - step / 2" :y="PAD.top" :width="step" :height="HEIGHT - PAD.top - PAD.bottom" fill="transparent" />
          <line :x1="x(i)" :x2="x(i)" :y1="PAD.top" :y2="HEIGHT - PAD.bottom" stroke-width="1" class="stroke-line-strong opacity-0 group-hover:opacity-100" />
        </g>
        <g v-for="(s, k) in series" :key="s.label" class="pointer-events-none">
          <path :d="path(s)" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" :class="stroke[s.tone]" />
          <template v-for="(p, i) in s.points" :key="p.month">
            <circle v-if="k === 0" :cx="x(i)" :cy="y(p.cents)" r="4" stroke-width="2" :class="[fill[s.tone], 'stroke-panel']" />
            <rect v-else :x="x(i) - 4" :y="y(p.cents) - 4" width="8" height="8" stroke-width="2" :class="[fill[s.tone], 'stroke-panel']" />
          </template>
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
