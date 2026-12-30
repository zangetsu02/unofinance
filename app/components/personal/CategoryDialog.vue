<script setup lang="ts">
/**
 * Creates a category (`category` null) or edits one: name, parent, colour, icon and, at the top level, kind. Emits `saved` after the server accepted it.
 * `parents` are the categories it may go under: top-level ones only, so a child of a child is never offered.
 */
import { CircleAlertIcon } from '@lucide/vue'
import type { Category } from '#shared/personal-types'
import { CATEGORY_HUES } from '#shared/theme'
import { CATEGORY_ICONS } from '#shared/category-style'

const NO_PARENT = 'none'
const KINDS = ['expense', 'income'] as const

const props = defineProps<{ category: Category | null, parents: Category[] }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [] }>()
const { t } = useI18n()

const form = ref({ name: '', parentId: NO_PARENT, kind: 'expense' as Category['kind'], color: 'slate' as Category['color'], icon: 'tag' as Category['icon'] })
const submitted = ref(false)
const error = ref('')
const pending = ref(false)

watch(open, (v) => {
  if (!v) return
  const c = props.category
  form.value = { name: c?.name ?? '', parentId: c?.parentId ?? NO_PARENT, kind: c?.kind ?? 'expense', color: c?.color ?? 'slate', icon: c?.icon ?? 'tag' }
  submitted.value = false
  error.value = ''
}, { immediate: true })
// A new child starts in its parent's colour.
watch(() => form.value.parentId, (id) => {
  const parent = props.parents.find(p => p.id === id)
  if (parent && !props.category) form.value.color = parent.color
})

const parentItems = computed(() => [{ value: NO_PARENT, label: t('categories.noParent') }, ...props.parents.map(p => ({ value: p.id, label: p.name }))])
// Same bounds as `categoryInput` on the server.
const nameProblem = computed(() => {
  const n = form.value.name.trim()
  return !n ? 'categories.nameRequired' : n.length > 60 ? 'categories.nameTooLong' : ''
})

async function submit() {
  submitted.value = true
  if (pending.value || nameProblem.value) return
  pending.value = true
  const { name, parentId, kind, color, icon } = form.value
  // A child takes its parent's kind on the server; `kind` is still required by the schema.
  const body = { name: name.trim(), parentId: parentId === NO_PARENT ? null : parentId, kind, color, icon }
  try {
    if (props.category) await $fetch(`/api/categories/${props.category.id}`, { method: 'PATCH', body })
    else await $fetch('/api/categories', { method: 'POST', body })
    open.value = false
    emit('saved')
  } catch (err) {
    error.value = t((err as { statusCode?: number }).statusCode === 400 ? 'categories.invalid' : 'categories.saveFailed')
  } finally {
    pending.value = false
  }
}

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const warn = 'flex items-center gap-1.5 text-warn'
const seg = {
  root: 'relative inline-flex w-fit isolate rounded-md border border-line bg-panel p-0.5',
  indicator: 'absolute -z-10 rounded bg-hover top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) w-(--segmented-control-indicator-width) h-(--segmented-control-indicator-height)',
  item: 'rounded border border-transparent px-3 py-1 text-muted outline-none focus-visible:ring-2 focus-visible:ring-acc data-[checked]:border-line-strong data-[checked]:font-semibold data-[checked]:text-text'
}
</script>

<template>
  <Dialog :open="open" @open-change="(v: boolean) => (open = v)">
    <DialogBackdrop class="fixed inset-0 bg-bg/60" />
    <DialogContent class="fixed top-[12%] left-1/2 w-md -translate-x-1/2 rounded-lg border border-line-strong bg-panel p-4 text-sm text-text shadow-lg">
      <form class="flex flex-col gap-3" novalidate @submit.prevent="submit">
        <div class="flex flex-col gap-1">
          <DialogTitle class="font-semibold">
            {{ t(category ? 'categories.edit' : 'categories.new') }}
          </DialogTitle>
          <DialogDescription class="text-muted">
            {{ t('categories.dialogDescription') }}
          </DialogDescription>
        </div>
        <Field :invalid="(submitted && !!nameProblem) || undefined" class="flex flex-col gap-1">
          <FieldLabel class="text-muted">
            {{ t('common.name') }}
          </FieldLabel>
          <Input v-model="form.name" name="name" autocomplete="off" :class="[ring, 'rounded-md border border-line-strong bg-bg px-2 py-1.5 data-invalid:border-warn']" />
          <FieldError v-if="submitted && nameProblem" :match="true" :class="warn">
            <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t(nameProblem) }}
          </FieldError>
        </Field>
        <SelectField v-model="form.parentId" :label="t('categories.parent')" :items="parentItems" />
        <Field v-if="form.parentId === NO_PARENT" class="flex flex-col gap-1">
          <FieldLabel class="text-muted">
            {{ t('categories.kind') }}
          </FieldLabel>
          <SegmentedControl :class="seg.root" :value="form.kind" @value-change="(v: string | null) => v && (form.kind = v as Category['kind'])">
            <SegmentedControlIndicator :class="seg.indicator" />
            <SegmentedControlItem v-for="k in KINDS" :key="k" :value="k" :class="seg.item">
              {{ t(`categories.kinds.${k}`) }}
            </SegmentedControlItem>
          </SegmentedControl>
        </Field>
        <Field class="flex flex-col gap-1.5">
          <FieldLabel class="text-muted">
            {{ t('categories.color') }}
          </FieldLabel>
          <RadioGroup class="flex flex-wrap gap-2" :value="form.color" @value-change="(v: string | null) => v && (form.color = v as Category['color'])">
            <Radio
              v-for="h in CATEGORY_HUES"
              :key="h"
              :value="h"
              :data-hue="h"
              :aria-label="t(`categories.hues.${h}`)"
              class="size-7 rounded-full border-2 border-(--hue-fg)/30 bg-(--hue-bg) outline-none focus-visible:ring-2 focus-visible:ring-acc data-checked:border-(--hue-fg)"
            >
              <RadioIndicator class="m-auto block size-2.5 rounded-full bg-(--hue-fg)" />
            </Radio>
          </RadioGroup>
        </Field>
        <Field class="flex flex-col gap-1.5">
          <FieldLabel class="text-muted">
            {{ t('categories.icon') }}
          </FieldLabel>
          <RadioGroup class="grid grid-cols-9 gap-1" :value="form.icon" @value-change="(v: string | null) => v && (form.icon = v as Category['icon'])">
            <Radio
              v-for="i in CATEGORY_ICONS"
              :key="i"
              :value="i"
              :data-hue="form.color"
              :aria-label="t(`categories.icons.${i}`)"
              class="grid size-9 place-items-center rounded-md text-muted outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-acc data-checked:bg-(--hue-bg) data-checked:text-(--hue-fg)"
            >
              <PersonalCategoryIcon :name="i" class="size-4" />
            </Radio>
          </RadioGroup>
        </Field>
        <div class="flex items-center gap-2 text-muted">
          {{ t('categories.preview') }}
          <PersonalCategoryBadge :category="{ name: form.name.trim() || t('categories.new'), color: form.color, icon: form.icon }" />
        </div>
        <p v-if="error" role="alert" :class="warn">
          <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ error }}
        </p>
        <div class="flex justify-end gap-2">
          <DialogClose type="button" :class="[ring, 'rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover']">
            {{ t('common.cancel') }}
          </DialogClose>
          <Button type="submit" :disabled="pending" :class="[ring, 'rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-panel disabled:opacity-60']">
            {{ t(category ? 'categories.save' : 'common.create') }}
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
</template>
