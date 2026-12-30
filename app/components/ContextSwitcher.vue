<script setup lang="ts">
import { ChevronsUpDownIcon, CircleAlertIcon, FolderKanbanIcon, PlusIcon } from '@lucide/vue'

const { t } = useI18n()
const { contexts, current, createProject } = useContexts()
const currentLabel = computed(() => contexts.value.find(c => c.id === current.value)?.label ?? t('common.personalFinance'))
const initials = computed(() => currentLabel.value.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase())

const { isOpen: dialogOpen } = useNewProjectDialog()
const name = ref('')
const error = ref('')
const pending = ref(false)

// Opened from here or from the palette: start clean either way.
watch(dialogOpen, (open) => {
  if (!open) return
  name.value = ''
  error.value = ''
})

function onAction(value: string) {
  if (value !== 'new') return navigateTo(value)
  dialogOpen.value = true
}

async function submit() {
  if (pending.value) return
  const trimmed = name.value.trim()
  // Same bounds as POST /api/projects.
  if (!trimmed) return (error.value = t('project.nameRequired'))
  if (trimmed.length > 60) return (error.value = t('project.nameTooLong'))
  pending.value = true
  try {
    const project = await createProject(trimmed)
    dialogOpen.value = false
    await navigateTo(`/p/${project.id}`)
  } catch (e) {
    error.value = (e as { statusCode?: number }).statusCode === 400
      ? t('project.nameInvalid')
      : t('project.createFailed')
  } finally {
    pending.value = false
  }
}

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const item = 'flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-muted outline-none data-highlighted:bg-hover data-highlighted:text-text data-highlighted:ring-1 data-highlighted:ring-line-strong'
</script>

<template>
  <Menu @action="onAction">
    <MenuTrigger id="context-switcher" :class="[ring, 'flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left font-semibold hover:bg-hover']" :title="t('nav.switchContext')">
      <span aria-hidden="true" class="grid size-7 shrink-0 place-items-center rounded-md bg-acc text-[12px] font-bold text-on-acc">{{ initials }}</span>
      <span class="truncate">{{ currentLabel }}</span>
      <ChevronsUpDownIcon aria-hidden="true" class="ml-auto size-3.5 text-faint" />
    </MenuTrigger>
    <MenuContent align="start" class="min-w-52 rounded-lg border border-line-strong bg-panel p-1 text-sm text-text shadow-lg">
      <MenuItem v-for="c in contexts" :key="c.id" :value="c.to" :class="item">
        {{ c.label }}
      </MenuItem>
      <MenuSeparator class="my-1 h-px bg-line" />
      <MenuItem value="/projects" :class="item">
        <FolderKanbanIcon aria-hidden="true" class="size-3.5" />{{ t('nav.allProjects') }}
      </MenuItem>
      <MenuItem value="new" :class="item">
        <PlusIcon aria-hidden="true" class="size-3.5" />{{ t('common.newProject') }}
      </MenuItem>
    </MenuContent>
  </Menu>

  <Dialog :open="dialogOpen" @open-change="(v: boolean) => (dialogOpen = v)">
    <DialogBackdrop class="fixed inset-0 bg-bg/60" />
    <!-- The menu item that opened it is gone once the menu closes: return focus to the switcher. -->
    <DialogContent final-focus="#context-switcher" class="fixed top-1/4 left-1/2 w-96 -translate-x-1/2 rounded-lg border border-line-strong bg-panel p-4 text-sm text-text shadow-lg">
      <form class="flex flex-col gap-3" novalidate @submit.prevent="submit">
        <div class="flex flex-col gap-1">
          <DialogTitle class="font-semibold">
            {{ t('common.newProject') }}
          </DialogTitle>
          <DialogDescription class="text-muted">
            {{ t('project.description') }}
          </DialogDescription>
        </div>
        <Field :invalid="!!error" class="flex flex-col gap-1">
          <FieldLabel class="text-muted">
            {{ t('common.name') }}
          </FieldLabel>
          <Input v-model="name" name="name" autocomplete="off" :class="[ring, 'rounded-md border border-line-strong bg-bg px-2 py-1.5']" @value-change="error = ''" />
          <FieldError v-if="error" :match="true" class="flex items-center gap-1.5 text-warn">
            <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ error }}
          </FieldError>
        </Field>
        <div class="flex justify-end gap-2">
          <DialogClose type="button" :class="[ring, 'rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover']">
            {{ t('common.cancel') }}
          </DialogClose>
          <Button type="submit" :disabled="pending" :class="[ring, 'rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-panel disabled:opacity-60']">
            {{ t('common.create') }}
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
</template>
