<script setup lang="ts">
import { TriangleAlert } from '@lucide/vue'
import type { Component } from 'vue'
import { WIDGETS, type WidgetKind, type WidgetLayout } from '#shared/widgets'
import ProjectKpis from './widgets/ProjectKpis.vue'
import ClientsTable from './widgets/ClientsTable.vue'
import Resources from './widgets/Resources.vue'
import Renewals from './widgets/Renewals.vue'
import AccountBalances from './widgets/AccountBalances.vue'
import SavingsJars from './widgets/SavingsJars.vue'
import MonthInOut from './widgets/MonthInOut.vue'
import SpendingByCategory from './widgets/SpendingByCategory.vue'
import UpcomingBills from './widgets/UpcomingBills.vue'
import Trend6m from './widgets/Trend6m.vue'

// Widgets read the data their dashboard page provides (projectDataKey, personalDataKey).
const components: Record<string, Component> = {
  'project-kpis': ProjectKpis, 'clients-table': ClientsTable, 'resources': Resources, 'renewals': Renewals,
  'account-balances': AccountBalances, 'savings-jars': SavingsJars, 'month-in-out': MonthInOut,
  'spending-by-category': SpendingByCategory, 'upcoming-bills': UpcomingBills, 'trend-6m': Trend6m
}

const { t } = useI18n()
const props = defineProps<{ context: string, kind: WidgetKind, editing: boolean }>()
const url = computed(() => `/api/dashboards/${encodeURIComponent(props.context)}`)
const { data } = await useFetch<WidgetLayout>(url)
const layout = ref<WidgetLayout>(data.value ?? [])
let confirmed = layout.value // last layout the server accepted
watch(data, (v) => {
  if (v) layout.value = confirmed = v
})

const error = ref('')
let inFlight = false
let dirty = false
// One PUT at a time, always sending the latest layout; edits made meanwhile are coalesced into the next PUT.
async function flush() {
  if (inFlight) {
    dirty = true
    return
  }
  inFlight = true
  do {
    dirty = false
    const body = layout.value
    try {
      await $fetch(url.value, { method: 'PUT', body })
      confirmed = body
    } catch {
      // A newer edit is already queued and will be sent next; otherwise show what the server really has.
      if (!dirty) {
        layout.value = confirmed
        error.value = t('widgets.saveFailed')
      }
    }
  } while (dirty)
  inFlight = false
}
function save(next: WidgetLayout) {
  layout.value = next
  error.value = ''
  return flush()
}

// While customising, hidden widgets stay in place (faded) so they can be turned back on where they are.
const shown = computed(() => (props.editing ? layout.value : layout.value.filter(w => w.visible)))
const info = (id: string) => WIDGETS[props.kind].find(w => w.id === id)
const label = (id: string) => { const w = info(id); return w ? t(w.labelKey) : id }

function toggle(i: number) {
  save(layout.value.map((w, j) => (j === i ? { ...w, visible: !w.visible } : w)))
}

const grid = useTemplateRef<HTMLElement>('grid')
async function move(i: number, by: -1 | 1) {
  const j = i + by
  if (j < 0 || j >= layout.value.length) return
  const next = [...layout.value]
  next.splice(j, 0, next.splice(i, 1)[0]!)
  save(next)
  // Focus follows the moved widget; at an edge its button turns disabled, so the widget itself takes focus.
  await nextTick()
  const box = grid.value?.querySelector<HTMLElement>(`[data-id="${next[j]!.id}"]`)
  if (!box || box.contains(document.activeElement)) return
  const btn = box.querySelector<HTMLButtonElement>(`button[data-move="${by < 0 ? 'up' : 'down'}"]`)
  ;(btn && !btn.disabled ? btn : box).focus()
}
</script>

<template>
  <div class="p-5">
    <p v-if="error" role="alert" class="mb-3 flex items-center gap-1.5 text-warn">
      <TriangleAlert class="size-4" aria-hidden="true" />{{ error }}
    </p>
    <p v-if="editing" class="mb-3 text-muted">
      {{ t('widgets.editHint') }}
    </p>
    <!-- Cards in a row share its height; short ones fill it (EmptyState grows) instead of leaving a hole below. -->
    <!-- Two columns from lg: at md the sidebar leaves too little room for two cards side by side. -->
    <div ref="grid" class="grid gap-4 lg:grid-flow-dense lg:grid-cols-2">
      <div
        v-for="(w, i) in shown"
        :key="w.id"
        :data-id="w.id"
        :tabindex="editing ? 0 : undefined"
        :class="['flex min-w-0 flex-col rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-acc', info(w.id)?.wide && 'lg:col-span-2']"
        @keydown.alt.up.prevent="editing && move(i, -1)"
        @keydown.alt.down.prevent="editing && move(i, 1)"
      >
        <DashboardWidgetToolbar v-if="editing" :label="label(w.id)" :visible="w.visible" :first="i === 0" :last="i === shown.length - 1" @move="by => move(i, by)" @toggle="toggle(i)" />
        <!-- normalizeLayout on the server keeps only catalog ids, and every catalog id is mapped above. -->
        <component :is="components[w.id]" :inert="editing" :class="['grow transition-opacity', !w.visible && 'opacity-40 grayscale']" />
      </div>
    </div>
  </div>
</template>
