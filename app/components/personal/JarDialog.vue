<script setup lang="ts">
/**
 * Creates a jar in `accountId` (`jar` null), optionally with money already in a bank box, or edits name, target and
 * target date of one. Emits `saved` after the server accepted it.
 */
import { CircleAlertIcon } from '@lucide/vue'
import type { Jar } from '#shared/personal-types'

const props = defineProps<{ accountId: string, jar: Jar | null }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [] }>()
const { t } = useI18n()

const form = ref({ name: '', targetCents: null as number | null, targetOn: '', inBoxCents: null as number | null })
const submitted = ref(false)
const error = ref('')
const pending = ref(false)

watch(open, (v) => {
  if (!v) return
  form.value = { name: props.jar?.name ?? '', targetCents: props.jar?.targetCents ?? null, targetOn: props.jar?.targetOn ?? '', inBoxCents: null }
  submitted.value = false
  error.value = ''
}, { immediate: true })

// Same bounds as `jarInput` on the server.
const nameProblem = computed(() => {
  const n = form.value.name.trim()
  return !n ? 'jars.nameRequired' : n.length > 60 ? 'jars.nameTooLong' : ''
})
const targetZero = computed(() => form.value.targetCents === 0)

async function submit(e: Event) {
  submitted.value = true
  const invalidAmount = (e.target as HTMLFormElement).querySelector('[aria-invalid="true"]')
  if (pending.value || nameProblem.value || targetZero.value || invalidAmount) return
  pending.value = true
  const body = { name: form.value.name.trim(), targetCents: form.value.targetCents, targetOn: form.value.targetOn || null }
  try {
    if (props.jar) await $fetch(`/api/jars/${props.jar.id}`, { method: 'PATCH', body })
    else await $fetch('/api/jars', { method: 'POST', body: { ...body, accountId: props.accountId, inBoxCents: Math.max(0, form.value.inBoxCents ?? 0) } })
    open.value = false
    emit('saved')
  } catch (err) {
    error.value = t((err as { statusCode?: number }).statusCode === 400 ? 'jars.invalid' : 'jars.saveFailed')
  } finally {
    pending.value = false
  }
}

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const input = `${ring} rounded-md border border-line-strong bg-bg px-2 py-1.5 data-invalid:border-warn`
const warn = 'flex items-center gap-1.5 text-warn'
</script>

<template>
  <Dialog :open="open" @open-change="(v: boolean) => (open = v)">
    <DialogBackdrop class="fixed inset-0 bg-bg/60" />
    <DialogContent class="fixed top-[12%] left-1/2 w-md -translate-x-1/2 rounded-lg border border-line-strong bg-panel p-4 text-sm text-text shadow-lg">
      <form class="flex flex-col gap-3" novalidate @submit.prevent="submit">
        <div class="flex flex-col gap-1">
          <DialogTitle class="font-semibold">
            {{ t(jar ? 'jars.edit' : 'jars.new') }}
          </DialogTitle>
          <DialogDescription class="text-muted">
            {{ t('jars.dialogDescription') }}
          </DialogDescription>
        </div>
        <Field :invalid="(submitted && !!nameProblem) || undefined" class="flex flex-col gap-1">
          <FieldLabel class="text-muted">
            {{ t('common.name') }}
          </FieldLabel>
          <Input v-model="form.name" name="name" autocomplete="off" :class="input" />
          <FieldError v-if="submitted && nameProblem" :match="true" :class="warn">
            <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t(nameProblem) }}
          </FieldError>
        </Field>
        <div class="grid grid-cols-2 gap-3">
          <div class="flex flex-col gap-1">
            <MoneyInput v-model="form.targetCents" :label="t('jars.target')" name="targetCents" />
            <p v-if="submitted && targetZero" :class="warn">
              <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('jars.targetZero') }}
            </p>
          </div>
          <Field class="flex flex-col gap-1">
            <FieldLabel class="text-muted">
              {{ t('jars.targetOn') }}
            </FieldLabel>
            <Input v-model="form.targetOn" type="date" name="targetOn" :class="input" />
          </Field>
        </div>
        <div v-if="!jar" class="flex flex-col gap-1">
          <MoneyInput v-model="form.inBoxCents" :label="t('jars.inBox')" name="inBoxCents" />
          <p class="text-meta text-muted">
            {{ t('jars.inBoxHint') }}
          </p>
        </div>
        <p v-if="error" role="alert" :class="warn">
          <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ error }}
        </p>
        <div class="flex justify-end gap-2">
          <DialogClose type="button" :class="[ring, 'rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover']">
            {{ t('common.cancel') }}
          </DialogClose>
          <Button type="submit" :disabled="pending" :class="[ring, 'rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-panel disabled:opacity-60']">
            {{ t(jar ? 'jars.save' : 'common.create') }}
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
</template>
