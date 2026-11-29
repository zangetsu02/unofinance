<script setup lang="ts">
import { ArrowDown, ArrowUp } from '@lucide/vue'
import { Switch, SwitchThumb } from '@ui-sdk/vue/switch'
import { WIDGETS, type WidgetKind, type WidgetLayout } from '#shared/widgets'

const { t } = useI18n()
const props = defineProps<{ kind: WidgetKind, layout: WidgetLayout }>()
const emit = defineEmits<{ change: [layout: WidgetLayout] }>()

const label = (id: string) => { const w = WIDGETS[props.kind].find(w => w.id === id); return w ? t(w.labelKey) : id }
const list = useTemplateRef<HTMLElement>('list')
const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'

function toggle(i: number, visible: boolean) {
  emit('change', props.layout.map((w, j) => (j === i ? { ...w, visible } : w)))
}

async function move(i: number, by: -1 | 1, button = false) {
  const j = i + by
  if (j < 0 || j >= props.layout.length) return
  const next = [...props.layout]
  next.splice(j, 0, next.splice(i, 1)[0]!)
  emit('change', next)
  // Rows are keyed by id so focus normally follows the moved row; restore it if a button lost focus by becoming disabled.
  await nextTick()
  const row = list.value?.querySelector<HTMLElement>(`[data-id="${next[j]!.id}"]`)
  if (!row || row.contains(document.activeElement)) return
  // Button users keep their button; Alt+arrow users (and buttons now disabled at the edge) get the row.
  const btn = button ? row.querySelector<HTMLButtonElement>(`button[data-move="${by < 0 ? 'up' : 'down'}"]`) : null
  ;(btn && !btn.disabled ? btn : row).focus()
}
</script>

<template>
  <ul ref="list" :aria-label="t('widgets.listLabel')" class="mb-4 flex max-w-md flex-col gap-1 rounded-lg border border-line bg-panel p-2">
    <li
      v-for="(w, i) in layout"
      :key="w.id"
      :data-id="w.id"
      tabindex="0"
      :class="[ring, 'flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-hover']"
      @keydown.alt.up.prevent="move(i, -1)"
      @keydown.alt.down.prevent="move(i, 1)"
    >
      <label class="flex flex-1 items-center gap-2">
        <Switch
          :checked="w.visible"
          :class="[ring, 'inline-flex h-5 w-9 items-center rounded-full border border-line-strong bg-raise p-0.5 data-[checked]:bg-acc']"
          @checked-change="(v: boolean) => toggle(i, v)"
        >
          <SwitchThumb class="size-3.5 rounded-full bg-muted transition-transform data-[checked]:translate-x-4 data-[checked]:bg-on-acc" />
        </Switch>
        {{ label(w.id) }}
      </label>
      <button type="button" data-move="up" :aria-label="t('widgets.moveUp')" :disabled="i === 0" :class="[ring, 'rounded p-1 text-muted hover:text-text disabled:opacity-30']" @click="move(i, -1, true)">
        <ArrowUp class="size-4" aria-hidden="true" />
      </button>
      <button type="button" data-move="down" :aria-label="t('widgets.moveDown')" :disabled="i === layout.length - 1" :class="[ring, 'rounded p-1 text-muted hover:text-text disabled:opacity-30']" @click="move(i, 1, true)">
        <ArrowDown class="size-4" aria-hidden="true" />
      </button>
    </li>
  </ul>
</template>
