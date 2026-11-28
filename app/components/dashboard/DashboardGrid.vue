<script setup lang="ts">
import { TriangleAlert } from '@lucide/vue'
import { WIDGETS, type WidgetKind, type WidgetLayout } from '#shared/widgets'

const props = defineProps<{ context: string, kind: WidgetKind, editing: boolean }>()
const url = computed(() => `/api/dashboards/${encodeURIComponent(props.context)}`)
const { data } = await useFetch<WidgetLayout>(url)
const layout = ref<WidgetLayout>(data.value ?? [])
watch(data, v => v && (layout.value = v))

const error = ref('')
let saving: Promise<unknown> = Promise.resolve()
function save(next: WidgetLayout) {
  const previous = layout.value
  layout.value = next
  error.value = ''
  // Serialised so the last write wins on the server too.
  saving = saving.then(() => $fetch(url.value, { method: 'PUT', body: next })).catch(() => {
    layout.value = previous
    error.value = 'Impossibile salvare la dashboard. Riprova.'
  })
}

const label = (id: string) => WIDGETS[props.kind].find(w => w.id === id)?.label ?? id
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
        :plan="kind === 'personal' ? 'Finanze' : 'Progetti'"
      />
    </div>
  </div>
</template>
