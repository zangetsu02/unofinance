<script setup lang="ts">
/**
 * Sets money aside in `jar` (`direction` deposit), takes it back (withdraw), or brings it to the amount the bank shows
 * for the box (set: the difference is recorded as one move). Dated `today` by default. Emits `saved`.
 */
import { CircleAlertIcon } from '@lucide/vue'
import { JAR_REFUSALS, type Jar } from '#shared/personal-types'

const props = defineProps<{ jar: Jar | null, direction: 'deposit' | 'withdraw' | 'set', today: string }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [] }>()
const { t } = useI18n()

// The server's two refusals, shown in the user's language; anything else is a generic message.
const refusals: Record<string, string> = { [JAR_REFUSALS.exceedsAvailable]: 'jars.exceedsAvailable', [JAR_REFUSALS.balanceTooLow]: 'jars.balanceTooLow' }

const form = ref({ amountCents: null as number | null, movedOn: '', note: '' })
const submitted = ref(false)
const error = ref('')
const pending = ref(false)

watch(open, (v) => {
  if (!v) return
  form.value = { amountCents: props.direction === 'set' ? props.jar?.balanceCents ?? null : null, movedOn: props.today, note: '' }
  submitted.value = false
  error.value = ''
}, { immediate: true })

// Zero is a valid box amount (emptied), never a valid deposit or withdrawal.
const amountProblem = computed(() => (props.direction === 'set' ? form.value.amountCents === null || form.value.amountCents < 0 : !form.value.amountCents))
const dateProblem = computed(() => !/^\d{4}-\d{2}-\d{2}$/.test(form.value.movedOn))

async function submit() {
  submitted.value = true
  if (pending.value || !props.jar || amountProblem.value || dateProblem.value) return
  pending.value = true
  const { amountCents, movedOn, note } = form.value
  try {
    const delta = props.direction === 'set' ? amountCents! - props.jar.balanceCents : amountCents! * (props.direction === 'withdraw' ? -1 : 1)
    if (delta) await $fetch(`/api/jars/${props.jar.id}/moves`, { method: 'POST', body: { amountCents: delta, movedOn, note: note.trim() } })
    open.value = false
    emit('saved')
  } catch (e) {
    const err = e as { statusCode?: number, data?: { statusMessage?: string } }
    error.value = t(refusals[err.data?.statusMessage ?? ''] ?? (err.statusCode === 400 ? 'jars.invalid' : 'jars.saveFailed'))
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
    <DialogContent class="fixed top-1/4 left-1/2 w-md -translate-x-1/2 rounded-lg border border-line-strong bg-panel p-4 text-sm text-text shadow-lg">
      <form class="flex flex-col gap-3" novalidate @submit.prevent="submit">
        <div class="flex flex-col gap-1">
          <DialogTitle class="font-semibold">
            {{ t(`jars.${direction}Title`, { name: jar?.name ?? '' }) }}
          </DialogTitle>
          <DialogDescription class="text-muted">
            {{ t(direction === 'set' ? 'jars.setDescription' : 'jars.moveDescription') }}
          </DialogDescription>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div class="flex flex-col gap-1">
            <MoneyInput v-model="form.amountCents" :label="t(direction === 'set' ? 'jars.setAmount' : 'jars.amount')" name="amountCents" />
            <!-- MoneyInput flags text that isn't an amount; an empty or zero one is only wrong here. -->
            <p v-if="submitted && amountProblem" :class="warn">
              <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('jars.amountRequired') }}
            </p>
          </div>
          <Field :invalid="(submitted && dateProblem) || undefined" class="flex flex-col gap-1">
            <FieldLabel class="text-muted">
              {{ t('jars.date') }}
            </FieldLabel>
            <Input v-model="form.movedOn" type="date" name="movedOn" :class="input" />
            <FieldError v-if="submitted && dateProblem" :match="true" :class="warn">
              <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('jars.dateRequired') }}
            </FieldError>
          </Field>
        </div>
        <Field class="flex flex-col gap-1">
          <FieldLabel class="text-muted">
            {{ t('jars.note') }}
          </FieldLabel>
          <Input v-model="form.note" name="note" autocomplete="off" maxlength="500" :class="input" />
        </Field>
        <p v-if="error" role="alert" :class="warn">
          <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ error }}
        </p>
        <div class="flex justify-end gap-2">
          <DialogClose type="button" :class="[ring, 'rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover']">
            {{ t('common.cancel') }}
          </DialogClose>
          <Button type="submit" :disabled="pending" :class="[ring, 'rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-panel disabled:opacity-60']">
            {{ t(`jars.${direction}`) }}
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
</template>
