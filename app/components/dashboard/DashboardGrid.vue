<script setup lang="ts">
import { TriangleAlert } from '@lucide/vue'
import { WIDGETS, type WidgetKind, type WidgetLayout } from '#shared/widgets'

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

const label = (id: string) => { const w = WIDGETS[props.kind].find(w => w.id === id); return w ? t(w.labelKey) : id }
const visible = computed(() => layout.value.filter(w => w.visible))
</script>

<template>
  <div class="p-5">
    <p v-if="error" role="alert" class="mb-3 flex items-center gap-1.5 text-warn">
      <TriangleAlert class="size-4" aria-hidden="true" />{{ error }}
    </p>
    <DashboardWidgetPicker v-if="editing" :kind="kind" :layout="layout" @change="save" />
    <div class="grid gap-3 md:grid-cols-2">
      <DashboardWidgetsPlaceholder
        v-for="w in visible"
        :key="w.id"
        :title="label(w.id)"
        :plan="t(kind === 'personal' ? 'widgets.planPersonal' : 'widgets.planProject')"
      />
    </div>
  </div>
</template>
