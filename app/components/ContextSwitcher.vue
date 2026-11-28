<script setup lang="ts">
import { ChevronsUpDownIcon, PlusIcon } from '@lucide/vue'

const { contexts, current, createProject } = useContexts()
const currentLabel = computed(() => contexts.value.find(c => c.id === current.value)?.label ?? 'Finanze personali')
const initials = computed(() => currentLabel.value.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase())

const dialogOpen = ref(false)
const name = ref('')
const error = ref('')

function onAction(value: string) {
  if (value === 'new') {
    name.value = ''
    error.value = ''
    dialogOpen.value = true
  } else {
    return navigateTo(value)
  }
}

async function submit() {
  try {
    const project = await createProject(name.value)
    dialogOpen.value = false
    await navigateTo(`/p/${project.id}`)
  } catch {
    error.value = 'Nome non valido: da 1 a 60 caratteri.'
  }
}

const item = 'flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-muted outline-none data-highlighted:bg-hover data-highlighted:text-text'
</script>

<template>
  <Menu @action="onAction">
    <MenuTrigger class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left font-semibold hover:bg-hover" title="Cambia contesto">
      <span aria-hidden="true" class="grid size-4.5 place-items-center rounded-[5px] bg-acc text-[11px] font-bold text-on-acc">{{ initials }}</span>
      <span class="truncate">{{ currentLabel }}</span>
      <ChevronsUpDownIcon aria-hidden="true" class="ml-auto size-3.5 text-faint" />
    </MenuTrigger>
    <MenuContent align="start" class="min-w-52 rounded-lg border border-line-strong bg-panel p-1 text-[13px] text-text shadow-lg">
      <MenuItem v-for="c in contexts" :key="c.id" :value="c.to" :class="item">
        {{ c.label }}
      </MenuItem>
      <MenuSeparator class="my-1 h-px bg-line" />
      <MenuItem value="new" :class="item">
        <PlusIcon aria-hidden="true" class="size-3.5" />Nuovo progetto
      </MenuItem>
    </MenuContent>
  </Menu>

  <Dialog :open="dialogOpen" @open-change="(v: boolean) => (dialogOpen = v)">
    <DialogBackdrop class="fixed inset-0 bg-bg/60" />
    <DialogContent class="fixed top-1/4 left-1/2 w-96 -translate-x-1/2 rounded-lg border border-line-strong bg-panel p-4 text-[13px] text-text shadow-lg">
      <form class="flex flex-col gap-3" @submit.prevent="submit">
        <DialogTitle class="font-semibold">
          Nuovo progetto
        </DialogTitle>
        <Field :invalid="!!error" class="flex flex-col gap-1">
          <FieldLabel class="text-muted">
            Nome
          </FieldLabel>
          <Input v-model="name" name="name" required maxlength="60" class="rounded-md border border-line-strong bg-bg px-2 py-1.5 outline-none focus:ring-2 focus:ring-acc" />
          <FieldError v-if="error" :match="true" class="text-neg">
            {{ error }}
          </FieldError>
        </Field>
        <div class="flex justify-end gap-2">
          <DialogClose class="rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold">
            Annulla
          </DialogClose>
          <Button type="submit" class="rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc">
            Crea
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
</template>
