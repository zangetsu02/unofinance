<script setup lang="ts">
import { CircleAlertIcon } from '@lucide/vue'
import type { Client } from '#shared/types'

// `client` null creates; otherwise edits it. Emits `saved` after a create, update or delete.
const props = defineProps<{ projectId: string, client: Client | null, today: string }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [] }>()
const { t, locale } = useI18n()

type Form = Omit<Client, 'id' | 'projectId'>
const blank = (): Form => ({ name: '', offer: '', oneOffCents: null, oneOffOn: null, feeCents: null, feeStartOn: null, feeEndOn: null })
const form = ref<Form>(blank())
const error = ref('')
const pending = ref(false)
const confirming = ref(false)
const formEl = ref<HTMLFormElement>()
// Remounts the fields on each open: a DateInput set to null keeps what was typed.
const generation = ref(0)

watch(open, (v) => {
  if (!v) return
  const { id: _id, projectId: _p, ...rest } = props.client ?? { id: '', projectId: '', ...blank() }
  form.value = { ...rest }
  error.value = ''
  confirming.value = false
  generation.value++
})

// Same rules as clientInput on the server.
function check(f: Form): string {
  if (!f.name.trim()) return t('clients.nameRequired')
  if (f.name.trim().length > 80) return t('clients.nameTooLong')
  if (f.offer.length > 500) return t('clients.offerTooLong')
  if (formEl.value?.querySelector('[aria-invalid="true"]')) return t('clients.amountInvalid')
  if ([f.oneOffCents, f.feeCents].some(c => c !== null && c > 100_000_000)) return t('clients.amountTooLarge')
  if ((f.oneOffCents === null) !== (f.oneOffOn === null)) return t('clients.oneOffPair')
  if ((f.feeCents === null) !== (f.feeStartOn === null)) return t('clients.feePair')
  if (f.feeEndOn !== null && f.feeStartOn === null) return t('clients.feeEndNoFee')
  if (f.feeEndOn !== null && f.feeStartOn !== null && f.feeEndOn < f.feeStartOn) return t('clients.feeEndBeforeStart')
  return ''
}

const base = computed(() => `/api/projects/${props.projectId}/clients`)

async function run(request: () => Promise<unknown>, failed: string) {
  if (pending.value) return
  pending.value = true
  try {
    await request()
    open.value = false
    emit('saved')
  } catch (e) {
    error.value = (e as { statusCode?: number }).statusCode === 400 ? t('clients.invalid') : failed
  } finally {
    pending.value = false
  }
}

function submit() {
  error.value = check(form.value)
  if (error.value) return
  const body = { ...form.value, name: form.value.name.trim() }
  return run(() => props.client
    ? $fetch(`${base.value}/${props.client.id}`, { method: 'PATCH', body })
    : $fetch(base.value, { method: 'POST', body }), t('clients.saveFailed'))
}

const remove = () => run(() => $fetch(`${base.value}/${props.client!.id}`, { method: 'DELETE' }), t('clients.deleteFailed'))

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const control = `${ring} rounded-md border border-line-strong bg-bg px-2 py-1.5`
const button = `${ring} rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover disabled:opacity-60`
</script>

<template>
  <Dialog :open="open" @open-change="(v: boolean) => (open = v)">
    <DialogBackdrop class="fixed inset-0 bg-bg/60" />
    <DialogContent class="fixed top-[10%] left-1/2 max-h-[80dvh] w-[32rem] -translate-x-1/2 overflow-y-auto rounded-lg border border-line-strong bg-panel p-4 text-[13px] text-text shadow-lg">
      <form :key="generation" ref="formEl" class="flex flex-col gap-3" novalidate @submit.prevent="submit">
        <div class="flex flex-col gap-1">
          <DialogTitle class="font-semibold">
            {{ client ? t('clients.edit') : t('clients.new') }}
          </DialogTitle>
          <DialogDescription class="text-muted">
            {{ t('clients.dialogDescription') }}
          </DialogDescription>
        </div>

        <Field class="flex flex-col gap-1">
          <FieldLabel class="text-muted">
            {{ t('common.name') }}
          </FieldLabel>
          <Input v-model="form.name" name="name" autocomplete="off" maxlength="80" :class="control" />
        </Field>
        <Field class="flex flex-col gap-1">
          <FieldLabel class="text-muted">
            {{ t('clients.offer') }}
          </FieldLabel>
          <Textarea v-model="form.offer" name="offer" rows="2" maxlength="500" :class="control" />
        </Field>

        <div class="grid grid-cols-2 gap-3">
          <MoneyInput v-model="form.oneOffCents" :label="t('clients.oneOff')" name="oneOffCents" />
          <Field class="flex flex-col gap-1">
            <FieldLabel class="text-muted">
              {{ t('clients.oneOffOn') }}
            </FieldLabel>
            <DateInput v-model:value="form.oneOffOn" :locale="locale" :class="control" />
          </Field>
          <MoneyInput v-model="form.feeCents" :label="t('clients.monthlyFee')" name="feeCents" />
          <Field class="flex flex-col gap-1">
            <FieldLabel class="text-muted">
              {{ t('clients.feeStartOn') }}
            </FieldLabel>
            <DateInput v-model:value="form.feeStartOn" :locale="locale" :class="control" />
          </Field>
          <Field class="col-start-2 flex flex-col gap-1">
            <FieldLabel class="text-muted">
              {{ t('clients.feeEndOn') }}
            </FieldLabel>
            <DateInput v-model:value="form.feeEndOn" :locale="locale" :class="control" />
          </Field>
          <Button v-if="client?.feeCents != null && !form.feeEndOn" type="button" :class="[button, 'col-start-2 justify-self-start']" @click="form.feeEndOn = today">
            {{ t('clients.endFee') }}
          </Button>
        </div>

        <p v-if="error" role="alert" class="flex items-center gap-1.5 text-warn">
          <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ error }}
        </p>

        <div v-if="confirming" class="flex items-center gap-2 rounded-md border border-line-strong p-2">
          <span class="grow">{{ t('clients.confirmDelete', { name: client!.name }) }}</span>
          <Button type="button" :class="button" @click="confirming = false">
            {{ t('common.cancel') }}
          </Button>
          <Button type="button" :disabled="pending" :class="button" @click="remove">
            {{ t('clients.confirmDeleteAction') }}
          </Button>
        </div>

        <div class="flex gap-2">
          <Button v-if="client && !confirming" type="button" :class="button" @click="confirming = true">
            {{ t('clients.delete') }}
          </Button>
          <DialogClose type="button" :class="[button, 'ml-auto']">
            {{ t('common.cancel') }}
          </DialogClose>
          <Button type="submit" :disabled="pending" :class="[ring, 'rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-panel disabled:opacity-60']">
            {{ client ? t('clients.save') : t('common.create') }}
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
</template>
