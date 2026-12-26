<script setup lang="ts">
import { CircleAlertIcon, PencilIcon, PlusIcon, Trash2Icon } from '@lucide/vue'
import { formatDate, type AppLocale } from '#shared/format'
import { keyParts, shortcutKey } from '#shared/shortcuts'
import type { MonthFigures, Project, Renewal } from '#shared/types'

type Row = { project: Project, month: MonthFigures, nextRenewal: Renewal | null }

const { t, locale } = useI18n()
useHead({ title: () => `${t('nav.projects')} · UnoFinance` })
const { renameProject, deleteProject } = useContexts()
const { open: openNew } = useNewProjectDialog()
const { data: rows, refresh } = await useFetch<Row[]>('/api/projects/overview', { key: 'projects-overview', default: () => [] })
const items = computed(() => rows.value.map(r => r.project))
const nameOf = (id: string) => items.value.find(p => p.id === id)?.name ?? ''

const open = (id: string) => navigateTo(`/p/${id}`)

// Rename dialog
const renameId = ref<string | null>(null)
const renameOpen = computed({ get: () => renameId.value !== null, set: (v) => { if (!v) renameId.value = null } })
const name = ref('')
const renameError = ref('')
const pending = ref(false)
function startRename(id: string) {
  name.value = nameOf(id)
  renameError.value = ''
  renameId.value = id
}
async function submitRename() {
  if (pending.value || !renameId.value) return
  const trimmed = name.value.trim()
  // Same bounds as PATCH /api/projects/:id.
  if (!trimmed) return (renameError.value = t('project.nameRequired'))
  if (trimmed.length > 60) return (renameError.value = t('project.nameTooLong'))
  pending.value = true
  try {
    await renameProject(renameId.value, trimmed)
    renameId.value = null
    await refresh()
  } catch (e) {
    renameError.value = (e as { statusCode?: number }).statusCode === 400 ? t('project.nameInvalid') : t('projectsPage.renameFailed')
  } finally {
    pending.value = false
  }
}

// Delete confirmation
const deleteId = ref<string | null>(null)
const deleteOpen = computed({ get: () => deleteId.value !== null, set: (v) => { if (!v) deleteId.value = null } })
const deleteError = ref('')
let deleteButton = ''
function startDelete(id: string) {
  deleteError.value = ''
  deleteButton = `delete-${id}`
  deleteId.value = id
}
// Rejecting keeps the dialog open; resolving closes it.
async function confirmDelete() {
  try {
    await deleteProject(deleteId.value!)
  } catch (e) {
    deleteError.value = t('projectsPage.deleteFailed')
    throw e
  }
  await refresh()
}
// The row's button is gone after a delete: fall back to the new-project button.
const afterDelete = () => document.getElementById(deleteButton) ?? document.getElementById('projects-new')

const createKey = keyParts(shortcutKey('create')).join(' ')
const { highlighted } = useListShortcuts({ onCreate: openNew, items, onOpen: open, onEdit: startRename })

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const btn = `${ring} rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover`
const iconBtn = `${ring} grid size-7 place-items-center rounded-md text-muted hover:bg-hover hover:text-text`
const dialog = 'fixed top-1/4 left-1/2 w-96 -translate-x-1/2 rounded-lg border border-line-strong bg-panel p-4 text-[13px] text-text shadow-lg'
</script>

<template>
  <div>
    <AppHeader :context="t('nav.projects')" :page="t('projectsPage.title')">
      <button id="projects-new" type="button" :class="[ring, 'ml-auto flex items-center gap-2 rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-bg']" @click="openNew">
        <PlusIcon aria-hidden="true" class="size-3.5" />{{ t('common.newProject') }}
        <kbd class="rounded border border-current/35 px-1 text-[11px] leading-none opacity-80">{{ createKey }}</kbd>
      </button>
    </AppHeader>

    <div class="max-w-[1180px] p-5">
      <p v-if="!rows.length" class="text-muted">
        {{ t('projectsPage.empty') }}
      </p>
      <div v-else class="overflow-hidden rounded-lg border border-line bg-panel">
        <table class="w-full border-collapse">
          <thead>
            <tr class="text-left text-[11.5px] text-faint">
              <th class="px-3.5 py-1.5 font-medium">
                {{ t('projectsPage.name') }}
              </th>
              <th class="px-3.5 py-1.5 text-right font-medium">
                {{ t('projectsPage.margin') }}
              </th>
              <th class="px-3.5 py-1.5 font-medium">
                {{ t('projectsPage.nextRenewal') }}
              </th>
              <th class="w-0 px-3.5 py-1.5 font-medium">
                <span class="sr-only">{{ t('projectsPage.actions') }}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(r, i) in rows"
              :key="r.project.id"
              :data-highlighted="i === highlighted ? '' : undefined"
              class="cursor-default border-t border-line hover:bg-hover data-highlighted:bg-acc-soft data-highlighted:shadow-[inset_2px_0_0_var(--acc)]"
              @mouseenter="highlighted = i"
              @click="open(r.project.id)"
            >
              <td class="px-3.5 py-2">
                <NuxtLink :to="`/p/${r.project.id}`" :class="[ring, 'rounded font-medium']" @click.stop>
                  {{ r.project.name }}
                </NuxtLink>
              </td>
              <td class="px-3.5 py-2 text-right">
                <MoneyAmount :cents="r.month.marginCents" tone="auto" />
              </td>
              <td class="px-3.5 py-2">
                <span v-if="r.nextRenewal" class="flex items-center gap-2">
                  <span class="num text-muted">{{ formatDate(r.nextRenewal.dueOn, locale as AppLocale) }}</span>
                  <span v-if="r.nextRenewal.status !== 'ok'" class="rounded border border-warn/40 bg-warn/10 px-1.5 text-[11px] text-warn">{{ t(`projectWidgets.status.${r.nextRenewal.status}`) }}</span>
                </span>
                <span v-else class="text-faint">{{ t('projectsPage.noRenewal') }}</span>
              </td>
              <td class="px-2 py-1" @click.stop>
                <div class="flex gap-0.5">
                  <button type="button" :class="iconBtn" :aria-label="`${t('projectsPage.rename')} ${r.project.name}`" :title="t('projectsPage.rename')" @click="startRename(r.project.id)">
                    <PencilIcon aria-hidden="true" class="size-3.5" />
                  </button>
                  <button :id="`delete-${r.project.id}`" type="button" :class="iconBtn" :aria-label="`${t('projectsPage.delete')} ${r.project.name}`" :title="t('projectsPage.delete')" @click="startDelete(r.project.id)">
                    <Trash2Icon aria-hidden="true" class="size-3.5" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <Dialog v-model:open="renameOpen">
      <DialogBackdrop class="fixed inset-0 bg-bg/60" />
      <DialogContent :class="dialog">
        <form class="flex flex-col gap-3" novalidate @submit.prevent="submitRename">
          <DialogTitle class="font-semibold">
            {{ t('projectsPage.renameTitle') }}
          </DialogTitle>
          <Field :invalid="!!renameError" class="flex flex-col gap-1">
            <FieldLabel class="text-muted">
              {{ t('common.name') }}
            </FieldLabel>
            <Input v-model="name" name="name" autocomplete="off" :class="[ring, 'rounded-md border border-line-strong bg-bg px-2 py-1.5']" @value-change="renameError = ''" />
            <FieldError v-if="renameError" :match="true" class="flex items-center gap-1.5 text-warn">
              <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ renameError }}
            </FieldError>
          </Field>
          <div class="flex justify-end gap-2">
            <DialogClose type="button" :class="btn">
              {{ t('common.cancel') }}
            </DialogClose>
            <Button type="submit" :disabled="pending" :class="[ring, 'rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-panel disabled:opacity-60']">
              {{ t('projectsPage.save') }}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>

    <AlertDialog v-model:open="deleteOpen">
      <AlertDialogBackdrop class="fixed inset-0 bg-bg/60" />
      <AlertDialogContent :final-focus="afterDelete" :class="[dialog, 'flex flex-col gap-3']">
        <div class="flex flex-col gap-1">
          <AlertDialogTitle class="font-semibold">
            {{ t('projectsPage.deleteTitle', { name: deleteId ? nameOf(deleteId) : '' }) }}
          </AlertDialogTitle>
          <AlertDialogDescription class="text-muted">
            {{ t('projectsPage.deleteText') }}
          </AlertDialogDescription>
        </div>
        <p v-if="deleteError" role="alert" class="flex items-center gap-1.5 text-warn">
          <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ deleteError }}
        </p>
        <div class="flex justify-end gap-2">
          <AlertDialogClose :class="btn">
            {{ t('common.cancel') }}
          </AlertDialogClose>
          <AlertDialogClose value="confirm" :class="[ring, 'rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-panel data-pending:opacity-60']" @action="confirmDelete">
            {{ t('projectsPage.delete') }}
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>
