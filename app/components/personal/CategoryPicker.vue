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

// Categories of `kind` first. Children carry the full path as label so typing the parent finds them too.
const groups = computed(() => categoryTree(props.categories, props.kind === 'income' ? ['income', 'expense'] : ['expense', 'income']))

function pick(id: string | null) {
  if (!id) return
  open.value = false
  emit('pick', id)
}

</script>

<template>
  <Dialog presentation="auto" :open="open" @open-change="(v: boolean) => (open = v)">
    <DialogBackdrop class="fixed inset-0 bg-bg/60" />
    <DialogContent class="dialog top-[14%] flex w-md flex-col gap-3 shadow-lg">
      <div class="flex flex-col gap-1">
        <DialogTitle class="text-section">
          {{ t('transactions.pickerTitle') }}
        </DialogTitle>
        <DialogDescription class="text-muted">
          {{ t('transactions.pickerDescription', count) }}
        </DialogDescription>
      </div>
      <Combobox default-open auto-highlight :modal="false" @value-change="(v: string | null) => pick(v)">
        <ComboboxInput autofocus :aria-label="t('transactions.searchCategory')" :placeholder="t('transactions.searchCategory')" class="field w-full" />
        <ComboboxContent :side-offset="4" class="popup w-(--anchor-width)">
          <ComboboxEmpty class="px-2 py-1.5 text-muted">
            {{ t('transactions.noCategories') }}
          </ComboboxEmpty>
          <ComboboxList>
            <ComboboxGroup v-for="g in groups" :key="g.kind">
              <ComboboxGroupLabel class="option-group-label">
                {{ t(`transactions.kinds.${g.kind}`) }}
              </ComboboxGroupLabel>
              <template v-for="{ parent, children } in g.branches" :key="parent.id">
                <ComboboxItem :value="parent.id" :label="parent.name" class="option">
                  <span aria-hidden="true" :data-hue="parent.color" class="grid size-5 shrink-0 place-items-center rounded-md bg-(--hue-bg) text-(--hue-fg)">
                    <PersonalCategoryIcon :name="parent.icon" class="size-3.5" />
                  </span>
                  <span class="truncate">{{ parent.name }}</span>
                </ComboboxItem>
                <ComboboxItem v-for="c in children" :key="c.id" :value="c.id" :label="`${parent.name} › ${c.name}`" class="option pl-9 text-muted data-highlighted:text-text">
                  <PersonalCategoryIcon :name="c.icon" :data-hue="c.color" class="size-3.5 shrink-0 text-(--hue-fg)" />
                  <span class="truncate"><span class="sr-only">{{ parent.name }} › </span>{{ c.name }}</span>
                </ComboboxItem>
              </template>
            </ComboboxGroup>
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </DialogContent>
  </Dialog>
</template>
