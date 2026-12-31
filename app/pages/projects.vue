<script setup lang="ts">
import { CircleAlertIcon, FolderIcon, PencilIcon, PlusIcon, Trash2Icon } from '@lucide/vue'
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
const dialog = 'dialog top-1/4 w-96 shadow-lg'
</script>

<template>
  <div>
    <AppHeader :page="t('projectsPage.title')">
      <button id="projects-new" type="button" class="btn-primary ml-auto" @click="openNew">
        <PlusIcon aria-hidden="true" class="size-3.5" />{{ t('common.newProject') }}
        <kbd class="rounded border border-current/35 px-1 text-micro leading-none opacity-80">{{ createKey }}</kbd>
      </button>
    </AppHeader>

    <div class="p-5">
      <EmptyState v-if="!rows.length" class="card" :icon="FolderIcon" :title="t('projectsPage.empty')">
        <Button class="btn" @click="openNew">
          {{ t('common.newProject') }}
        </Button>
      </EmptyState>
      <!-- A list, not a table: the columns squeezed project names on a phone. -->
      <ul v-else class="overflow-hidden card">
        <li
          v-for="(r, i) in rows"
          :key="r.project.id"
          :data-highlighted="i === highlighted ? '' : undefined"
          class="flex cursor-default items-center gap-3 border-t border-line px-4 py-3 first:border-t-0 hover:bg-hover data-highlighted:bg-acc-soft"
          @mouseenter="highlighted = i"
          @click="open(r.project.id)"
        >
          <span class="min-w-0 grow">
            <NuxtLink :to="`/p/${r.project.id}`" :class="[ring, 'block truncate rounded font-medium']" @click.stop>
              {{ r.project.name }}
            </NuxtLink>
            <span class="flex flex-wrap items-center gap-x-2 text-meta text-muted">
              <template v-if="r.nextRenewal">
                {{ t('projectsPage.nextRenewal') }}
                <span class="num">{{ formatDate(r.nextRenewal.dueOn, locale as AppLocale) }}</span>
                <span v-if="r.nextRenewal.status !== 'ok'" class="rounded border border-warn/40 bg-warn/10 px-1.5 text-micro text-warn">{{ t(`projectWidgets.status.${r.nextRenewal.status}`) }}</span>
              </template>
              <span v-else>{{ t('projectsPage.noRenewalPlanned') }}</span>
            </span>
          </span>
          <span class="shrink-0 text-right">
            <MoneyAmount :cents="r.month.marginCents" tone="auto" class="text-section" />
            <span class="block text-meta text-muted">{{ t('projectsPage.margin') }}</span>
          </span>
          <span class="flex shrink-0 gap-0.5" @click.stop>
            <button type="button" class="icon-btn" :aria-label="`${t('projectsPage.rename')} ${r.project.name}`" :title="t('projectsPage.rename')" @click="startRename(r.project.id)">
              <PencilIcon aria-hidden="true" class="size-3.5" />
            </button>
            <button :id="`delete-${r.project.id}`" type="button" class="icon-btn" :aria-label="`${t('projectsPage.delete')} ${r.project.name}`" :title="t('projectsPage.delete')" @click="startDelete(r.project.id)">
              <Trash2Icon aria-hidden="true" class="size-3.5" />
            </button>
          </span>
        </li>
      </ul>
    </div>

    <Dialog v-model:open="renameOpen">
      <DialogBackdrop class="fixed inset-0 bg-bg/60" />
      <DialogContent :class="dialog">
        <form class="flex flex-col gap-3" novalidate @submit.prevent="submitRename">
          <DialogTitle class="text-section">
            {{ t('projectsPage.renameTitle') }}
          </DialogTitle>
          <Field :invalid="!!renameError" class="flex flex-col gap-1">
            <FieldLabel class="text-muted">
              {{ t('common.name') }}
            </FieldLabel>
            <Input v-model="name" name="name" autocomplete="off" class="field" @value-change="renameError = ''" />
            <FieldError v-if="renameError" :match="true" class="flex items-center gap-1.5 text-warn">
              <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ renameError }}
            </FieldError>
          </Field>
          <div class="flex justify-end gap-2">
            <DialogClose type="button" class="btn">
              {{ t('common.cancel') }}
            </DialogClose>
            <Button type="submit" :disabled="pending" class="btn-primary">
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
          <AlertDialogTitle class="text-section">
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
          <AlertDialogClose class="btn">
            {{ t('common.cancel') }}
          </AlertDialogClose>
          <AlertDialogClose value="confirm" class="btn-primary" @action="confirmDelete">
            {{ t('projectsPage.delete') }}
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>
