<script setup lang="ts">
/**
 * Searchable two-level category list in a dialog. Categories of `kind` come first; the other kind follows,
 * so a refund (an inflow) can still go to an expense category. Emits `pick` with the chosen id and closes.
 */
import type { Category } from '#shared/personal-types'

const props = defineProps<{ categories: Category[], kind: Category['kind'], count: number }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ pick: [categoryId: string] }>()
const { t } = useI18n()

// Each parent followed by its children, labelled with the full path so typing the parent finds them too.
const groups = computed(() => {
  const byName = (a: Category, b: Category) => a.name.localeCompare(b.name)
  const list = (kind: Category['kind']) => props.categories.filter(c => c.kind === kind && !c.parentId).sort(byName).flatMap(p => [
    { id: p.id, label: p.name, child: false },
    ...props.categories.filter(c => c.parentId === p.id).sort(byName).map(c => ({ id: c.id, label: `${p.name} › ${c.name}`, child: true }))
  ])
  const kinds: Category['kind'][] = props.kind === 'income' ? ['income', 'expense'] : ['expense', 'income']
  return kinds.map(kind => ({ kind, items: list(kind) })).filter(g => g.items.length)
})

function pick(id: string | null) {
  if (!id) return
  open.value = false
  emit('pick', id)
}

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
</script>

<template>
  <Dialog :open="open" @open-change="(v: boolean) => (open = v)">
    <DialogBackdrop class="fixed inset-0 bg-bg/60" />
    <DialogContent class="fixed top-[14%] left-1/2 flex w-md -translate-x-1/2 flex-col gap-3 rounded-lg border border-line-strong bg-panel p-4 text-[13px] text-text shadow-lg">
      <div class="flex flex-col gap-1">
        <DialogTitle class="font-semibold">
          {{ t('transactions.pickerTitle') }}
        </DialogTitle>
        <DialogDescription class="text-muted">
          {{ t('transactions.pickerDescription', count) }}
        </DialogDescription>
      </div>
      <Combobox default-open auto-highlight :modal="false" @value-change="(v: string | null) => pick(v)">
        <ComboboxInput autofocus :aria-label="t('transactions.searchCategory')" :placeholder="t('transactions.searchCategory')" :class="[ring, 'w-full rounded-md border border-line-strong bg-bg px-2 py-1.5']" />
        <ComboboxContent :side-offset="4" class="max-h-72 w-(--anchor-width) overflow-y-auto rounded-md border border-line-strong bg-panel p-1 text-[13px] text-text shadow-lg">
          <ComboboxEmpty class="px-2 py-1.5 text-muted">
            {{ t('transactions.noCategories') }}
          </ComboboxEmpty>
          <ComboboxList>
            <ComboboxGroup v-for="g in groups" :key="g.kind">
              <ComboboxGroupLabel class="px-2 pt-2 pb-1 text-[11.5px] font-medium text-faint">
                {{ t(`transactions.kinds.${g.kind}`) }}
              </ComboboxGroupLabel>
              <ComboboxItem
                v-for="c in g.items"
                :key="c.id"
                :value="c.id"
                :label="c.label"
                :class="['cursor-default rounded px-2 py-1 data-highlighted:bg-hover', c.child && 'pl-6']"
              >
                {{ c.label }}
              </ComboboxItem>
            </ComboboxGroup>
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </DialogContent>
  </Dialog>
</template>
