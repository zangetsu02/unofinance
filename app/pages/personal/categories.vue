<script setup lang="ts">
import { CircleAlertIcon, PencilIcon, PlusIcon, Trash2Icon } from '@lucide/vue'
import { AlertDialog, AlertDialogBackdrop, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, createConfirm } from '@ui-sdk/vue/alert-dialog'
import { keyParts, shortcutKey } from '#shared/shortcuts'
import type { Category, Rule } from '#shared/personal-types'
import { categoryLabels } from '#shared/ledger'

useLastContext().value = '/personal'
const { t } = useI18n()
useHead({ title: () => `${t('personalNav.categories')} · ${t('common.personalFinance')} · UnoFinance` })
const { data: categories, refresh } = await useFetch<Category[]>('/api/categories', { key: 'categories', default: () => [] })
const { data: rules, refresh: refreshRules } = await useFetch<Rule[]>('/api/rules', { default: () => [] })

// Parents first, each followed by its children: the order rows are shown and walked with j/k.
const ordered = computed(() => categories.value.filter(c => !c.parentId).flatMap(p => [p, ...categories.value.filter(c => c.parentId === p.id)]))
const find = (id: string) => categories.value.find(c => c.id === id) ?? null
const labels = computed(() => categoryLabels(categories.value))
const byId = computed(() => new Map(categories.value.map(c => [c.id, c])))
const fullName = (id: string) => labels.value.get(id) ?? ''

const editing = ref<Category | null>(null)
const dialogOpen = ref(false)
function openDialog(category: Category | null) {
  editing.value = category
  dialogOpen.value = true
}
// Only top-level categories can be parents, and a category with children must stay top-level.
const parents = computed(() => {
  const self = editing.value
  if (self && categories.value.some(c => c.parentId === self.id)) return []
  return categories.value.filter(c => !c.parentId && c.id !== self?.id)
})
const { highlighted } = useListShortcuts({ onCreate: () => openDialog(null), items: ordered, onOpen: id => openDialog(find(id)), onEdit: id => openDialog(find(id)) })

const confirm = createConfirm<{ title: string }>()
const ConfirmContent = AlertDialogContent<{ title: string }>
const error = ref('')
async function remove(category: Category) {
  if (!await confirm({ title: t('categories.deleteTitle', { name: category.name }) })) return
  error.value = ''
  try {
    await $fetch(`/api/categories/${category.id}`, { method: 'DELETE' })
    await Promise.all([refresh(), refreshRules()])
  } catch (e) {
    error.value = t((e as { statusCode?: number }).statusCode === 409 ? 'categories.hasChildren' : 'categories.deleteFailed')
  }
}

const applied = ref<number | null>(null)
async function removeRule(id: string) {
  error.value = ''
  try {
    await $fetch(`/api/rules/${id}`, { method: 'DELETE' })
    await refreshRules()
  } catch {
    error.value = t('categories.ruleDeleteFailed')
  }
}
async function applyRules() {
  error.value = ''
  try {
    applied.value = (await $fetch<{ updated: number }>('/api/rules/apply', { method: 'POST' })).updated
  } catch {
    error.value = t('categories.applyFailed')
  }
}

const createKey = keyParts(shortcutKey('create')).join(' ')
const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const btn = `${ring} inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover`
const iconBtn = `${ring} grid size-7 place-items-center rounded-md text-muted hover:bg-hover hover:text-text`
const th = 'px-3.5 py-1.5 font-medium'
const heading = 'text-[11.5px] font-medium text-faint'
</script>

<template>
  <div>
    <AppHeader :page="t('personalNav.categories')">
      <button id="categories-new" type="button" :class="[ring, 'ml-auto flex items-center gap-2 rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-bg']" @click="openDialog(null)">
        <PlusIcon aria-hidden="true" class="size-3.5" />{{ t('categories.new') }}
        <kbd class="rounded border border-current/35 px-1 text-[11px] leading-none opacity-80">{{ createKey }}</kbd>
      </button>
    </AppHeader>

    <div class="flex flex-col gap-5 p-5">
      <p v-if="error" role="alert" class="flex items-center gap-1.5 text-warn">
        <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ error }}
      </p>

      <ul class="overflow-hidden rounded-lg border border-line bg-panel">
        <li
          v-for="(c, i) in ordered"
          :key="c.id"
          :data-highlighted="i === highlighted ? '' : undefined"
          class="flex items-center gap-3 border-t border-line px-3.5 py-1.5 first:border-t-0 hover:bg-hover data-highlighted:bg-acc-soft data-highlighted:shadow-[inset_2px_0_0_var(--acc)]"
          @mouseenter="highlighted = i"
        >
          <span :class="c.parentId && 'pl-6'"><PersonalCategoryBadge :category="c" /></span>
          <span v-if="!c.parentId" class="text-muted">{{ t(`categories.kinds.${c.kind}`) }}</span>
          <span class="ml-auto flex gap-0.5">
            <button type="button" :class="iconBtn" :aria-label="t('categories.editOf', { name: c.name })" :title="t('categories.edit')" @click="openDialog(c)">
              <PencilIcon aria-hidden="true" class="size-3.5" />
            </button>
            <button type="button" :class="iconBtn" :aria-label="t('categories.deleteOf', { name: c.name })" :title="t('categories.delete')" @click="remove(c)">
              <Trash2Icon aria-hidden="true" class="size-3.5" />
            </button>
          </span>
        </li>
      </ul>

      <section class="flex flex-col gap-2">
        <div class="flex items-center gap-3">
          <h2 :class="heading">
            {{ t('categories.rules') }}
          </h2>
          <span v-if="applied !== null" role="status" class="text-muted">{{ t('categories.applied', applied) }}</span>
          <Button :class="[btn, 'ml-auto']" :disabled="!rules.length" @click="applyRules">
            {{ t('categories.apply') }}
          </Button>
        </div>
        <p v-if="!rules.length" class="text-muted">
          {{ t('categories.noRules') }}
        </p>
        <div v-else class="overflow-hidden rounded-lg border border-line bg-panel">
          <table class="w-full border-collapse">
            <thead>
              <tr class="text-left text-[11.5px] text-faint">
                <th :class="th">
                  {{ t('categories.pattern') }}
                </th>
                <th :class="th">
                  {{ t('categories.direction') }}
                </th>
                <th :class="th">
                  {{ t('categories.category') }}
                </th>
                <th :class="[th, 'w-0']">
                  <span class="sr-only">{{ t('categories.actions') }}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in rules" :key="r.id" class="border-t border-line">
                <td class="px-3.5 py-1.5 font-medium">
                  {{ r.pattern }}
                </td>
                <td class="px-3.5 py-1.5 text-muted">
                  {{ t(`categories.directions.${r.direction}`) }}
                </td>
                <td class="px-3.5 py-1.5">
                  <PersonalCategoryBadge :category="byId.get(r.categoryId) ?? null" :label="fullName(r.categoryId)" />
                </td>
                <td class="px-2 py-1">
                  <button type="button" :class="iconBtn" :aria-label="t('categories.deleteRuleOf', { pattern: r.pattern })" :title="t('categories.delete')" @click="removeRule(r.id)">
                    <Trash2Icon aria-hidden="true" class="size-3.5" />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <PersonalCategoryDialog v-model:open="dialogOpen" :category="editing" :parents="parents" @saved="refresh()" />

    <AlertDialog :controller="confirm.controller">
      <AlertDialogBackdrop class="fixed inset-0 bg-bg/60" />
      <ConfirmContent v-slot="{ state }" class="fixed top-1/4 left-1/2 w-96 -translate-x-1/2 rounded-lg border border-line-strong bg-panel p-4 text-sm text-text shadow-lg">
        <AlertDialogTitle class="font-semibold">
          {{ state.payload?.title }}
        </AlertDialogTitle>
        <AlertDialogDescription class="mt-1 text-muted">
          {{ t('categories.deleteText') }}
        </AlertDialogDescription>
        <div class="mt-3 flex justify-end gap-2">
          <AlertDialogClose :class="btn">
            {{ t('common.cancel') }}
          </AlertDialogClose>
          <AlertDialogClose value="confirm" :class="[ring, 'rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc']">
            {{ t('categories.delete') }}
          </AlertDialogClose>
        </div>
      </ConfirmContent>
    </AlertDialog>
  </div>
</template>
