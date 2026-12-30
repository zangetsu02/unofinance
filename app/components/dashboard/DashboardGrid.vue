<script setup lang="ts">
import { TriangleAlert } from '@lucide/vue'
import type { Component } from 'vue'
import type { WidgetKind, WidgetLayout } from '#shared/widgets'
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

const visible = computed(() => layout.value.filter(w => w.visible))
</script>

<template>
  <div class="p-5">
    <p v-if="error" role="alert" class="mb-3 flex items-center gap-1.5 text-warn">
      <TriangleAlert class="size-4" aria-hidden="true" />{{ error }}
    </p>
    <DashboardWidgetPicker v-if="editing" :kind="kind" :layout="layout" @change="save" />
    <div class="grid gap-4 md:grid-flow-dense md:grid-cols-2 md:items-start">
      <!-- normalizeLayout on the server keeps only catalog ids, and every catalog id is mapped above. -->
      <component :is="components[w.id]" v-for="w in visible" :key="w.id" />
    </div>
  </div>
</template>
