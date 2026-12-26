<script setup lang="ts">
import { BoxIcon, ChevronRightIcon, GlobeIcon, HardDriveIcon, PencilIcon, PlusIcon, ServerIcon, Trash2Icon } from '@lucide/vue'
import { AlertDialog, AlertDialogBackdrop, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, createConfirm } from '@ui-sdk/vue/alert-dialog'
import { addMonths, monthOf, renewals, resourceCostIn } from '#shared/project-math'
import { formatDate, type AppLocale } from '#shared/format'
import type { Project, Resource, ResourceKind } from '#shared/types'

const route = useRoute()
const { t, locale } = useI18n()
const projectId = computed(() => route.params.projectId as string)
const { data: project, error } = await useFetch<Project>(() => `/api/projects/${projectId.value}`)
if (error.value || !project.value) {
  const statusCode = error.value?.statusCode ?? 404
  throw createError({ statusCode, ...(statusCode === 404 && { statusMessage: t('error.projectNotFound') }), fatal: true })
}
useLastContext().value = `/p/${projectId.value}`
useHead({ title: () => `${t('nav.resources')} · ${project.value?.name} · UnoFinance` })

const base = computed(() => `/api/projects/${projectId.value}/resources`)
const { data: resources, refresh } = await useFetch<Resource[]>(base, { default: () => [] })

// Computed once on the server render and carried to the client, so both agree on the day.
// shortcut: stays fixed for the tab's lifetime, a page left open past midnight shows yesterday's statuses until reload.
const today = useState('uf-today', () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
})

const rows = computed(() => resources.value.map(r => ({
  ...r,
  cost: resourceCostIn(r, monthOf(today.value)),
  last: r.payments[0],
  renewal: renewals([r], today.value)[0],
  inactive: r.deactivatedOn !== null && r.deactivatedOn <= today.value
})))

const icons: Record<ResourceKind, typeof ServerIcon> = { vps: ServerIcon, domain: GlobeIcon, storage: HardDriveIcon, other: BoxIcon }
const date = (d: string) => formatDate(d, locale.value as AppLocale)
const dash = '—'

const expanded = ref<string | null>(null)
const toggle = (id: string) => (expanded.value = expanded.value === id ? null : id)
const editing = ref<Resource | null>(null)
const resourceOpen = ref(false)
const renewing = ref<Resource | null>(null)
const paymentOpen = ref(false)
const deactivating = ref<Resource | null>(null)
const deactivateOn = ref('')
const failed = ref(false)

const find = (id: string) => resources.value.find(r => r.id === id) ?? null
const openResource = (r: Resource | null) => ((editing.value = r), (resourceOpen.value = true))
const renew = (r: Resource) => ((renewing.value = r), (paymentOpen.value = true))
const deactivate = (r: Resource) => ((deactivating.value = r), (deactivateOn.value = today.value))

const { highlighted } = useListShortcuts({ onCreate: () => openResource(null), items: resources, onOpen: toggle, onEdit: id => openResource(find(id)) })

async function run(request: () => Promise<unknown>) {
  failed.value = false
  try {
    await request()
    await refresh()
  } catch {
    failed.value = true
  }
}
const patch = (r: Resource, deactivatedOn: string | null) =>
  $fetch(`${base.value}/${r.id}`, { method: 'PATCH', body: { kind: r.kind, name: r.name, provider: r.provider, deactivatedOn } })
async function confirmDeactivate() {
  const r = deactivating.value
  if (!r || !/^\d{4}-\d{2}-\d{2}$/.test(deactivateOn.value)) return
  deactivating.value = null
  await run(() => patch(r, deactivateOn.value))
}

const confirm = createConfirm<{ title: string }>()
const ConfirmContent = AlertDialogContent<{ title: string }>
async function removePayment(r: Resource, paymentId: string, paidOn: string) {
  if (await confirm({ title: t('resources.deletePaymentTitle', { date: date(paidOn) }) })) await run(() => $fetch(`${base.value}/${r.id}/payments/${paymentId}`, { method: 'DELETE' }))
}
async function removeResource(r: Resource) {
  if (await confirm({ title: t('resources.deleteTitle', { name: r.name }) })) await run(() => $fetch(`${base.value}/${r.id}`, { method: 'DELETE' }))
}

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const btn = `${ring} inline-flex items-center gap-1 rounded-md border border-line-strong bg-panel px-2 py-0.5 hover:bg-hover`
const iconBtn = `${ring} rounded p-1 text-muted hover:bg-hover hover:text-text`
const pill = 'rounded-full border px-1.5 text-[11px] whitespace-nowrap'
const pillWarn = `${pill} border-warn/40 bg-warn/10 text-warn`
</script>

<template>
  <div>
    <AppHeader :context="project!.name" :page="t('nav.resources')">
      <Button :class="[ring, 'ml-auto inline-flex items-center gap-1.5 rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-bg']" @click="openResource(null)">
        <PlusIcon aria-hidden="true" class="size-3.5" />{{ t('resources.new') }}<kbd class="rounded border border-on-acc/30 px-1 text-[11px] leading-none">C</kbd>
      </Button>
    </AppHeader>
    <div class="max-w-6xl p-5">
      <p v-if="failed" role="alert" class="mb-3 text-warn">
        {{ t('resources.saveFailed') }}
      </p>
      <div v-if="!rows.length" class="flex flex-col items-start gap-2 rounded-lg border border-line bg-panel p-6">
        <p class="text-muted">
          {{ t('resources.empty') }}
        </p>
        <Button :class="btn" @click="openResource(null)">
          <PlusIcon aria-hidden="true" class="size-3.5" />{{ t('resources.new') }}
        </Button>
      </div>
      <div v-else class="overflow-x-auto rounded-lg border border-line bg-panel">
        <table class="w-full border-collapse">
          <thead class="text-left text-[11.5px] text-faint">
            <tr class="border-b border-line">
              <th class="w-8 px-2 py-2">
                <span class="sr-only">{{ t('resources.history') }}</span>
              </th>
              <th class="px-3 py-2 font-medium">
                {{ t('resources.kind') }}
              </th>
              <th class="px-3 py-2 font-medium">
                {{ t('common.name') }}
              </th>
              <th class="px-3 py-2 font-medium">
                {{ t('resources.provider') }}
              </th>
              <th class="px-3 py-2 text-right font-medium">
                {{ t('resources.monthlyCost') }}
              </th>
              <th class="px-3 py-2 font-medium">
                {{ t('resources.lastPayment') }}
              </th>
              <th class="px-3 py-2 font-medium">
                {{ t('resources.renewal') }}
              </th>
              <th class="px-3 py-2">
                <span class="sr-only">{{ t('resources.actions') }}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <template v-for="(r, i) in rows" :key="r.id">
              <tr
                :data-highlighted="highlighted === i || undefined"
                :class="['border-b border-line last:border-b-0 hover:bg-hover data-highlighted:bg-acc-soft data-highlighted:shadow-[inset_2px_0_0_var(--acc)]', r.inactive && 'text-faint']"
                @click="highlighted = i"
              >
                <td class="px-2 py-1.5">
                  <Button :class="iconBtn" :aria-expanded="expanded === r.id" :aria-controls="`history-${r.id}`" :aria-label="t('resources.historyOf', { name: r.name })" @click="toggle(r.id)">
                    <ChevronRightIcon aria-hidden="true" :class="['size-4 transition-transform', expanded === r.id && 'rotate-90']" />
                  </Button>
                </td>
                <td class="px-3 py-1.5">
                  <span class="inline-flex items-center gap-1.5">
                    <component :is="icons[r.kind]" aria-hidden="true" class="size-4 text-muted" />{{ t(`resources.kinds.${r.kind}`) }}
                  </span>
                </td>
                <td class="px-3 py-1.5">
                  <span class="inline-flex flex-wrap items-center gap-1.5">
                    {{ r.name }}
                    <span v-if="r.deactivatedOn" :class="[pill, 'border-line-strong text-muted']">{{ t('resources.deactivatedOn', { date: date(r.deactivatedOn) }) }}</span>
                  </span>
                </td>
                <td class="px-3 py-1.5 text-muted">
                  {{ r.provider || dash }}
                </td>
                <td class="num px-3 py-1.5">
                  <MoneyAmount :cents="r.cost" />
                </td>
                <td class="px-3 py-1.5 whitespace-nowrap">
                  <template v-if="r.last">
                    <MoneyAmount :cents="r.last.amountCents" /><span class="text-muted"> · {{ t('resources.monthsCount', r.last.months) }} · {{ date(r.last.paidOn) }}</span>
                  </template>
                  <span v-else class="text-muted">{{ dash }}</span>
                </td>
                <td class="px-3 py-1.5 whitespace-nowrap">
                  <span v-if="r.renewal" class="inline-flex items-center gap-1.5">
                    {{ date(r.renewal.dueOn) }}
                    <span v-if="r.renewal.status !== 'ok'" :class="pillWarn">{{ t(`resources.status.${r.renewal.status}`) }}</span>
                  </span>
                  <span v-else class="text-muted">{{ dash }}</span>
                </td>
                <td class="px-3 py-1.5">
                  <span class="flex justify-end gap-1.5">
                    <Button :class="btn" @click="renew(r)">{{ t('resources.renew') }}</Button>
                    <Button v-if="r.deactivatedOn" :class="btn" @click="run(() => patch(r, null))">{{ t('resources.reactivate') }}</Button>
                    <Button v-else :class="btn" @click="deactivate(r)">{{ t('resources.deactivate') }}</Button>
                    <Button :class="iconBtn" :aria-label="t('resources.editOf', { name: r.name })" @click="openResource(r)">
                      <PencilIcon aria-hidden="true" class="size-3.5" />
                    </Button>
                  </span>
                </td>
              </tr>
              <tr v-if="expanded === r.id" :id="`history-${r.id}`" class="border-b border-line bg-bg">
                <td />
                <td colspan="7" class="px-3 py-2">
                  <h2 class="mb-1 text-[11.5px] font-medium text-faint">
                    {{ t('resources.history') }}
                  </h2>
                  <p v-if="!r.payments.length" class="text-muted">
                    {{ t('resources.noPayments') }}
                  </p>
                  <ul v-else class="flex flex-col">
                    <li v-for="p in r.payments" :key="p.id" class="flex items-center gap-3 py-0.5">
                      <span class="w-24">{{ date(p.paidOn) }}</span>
                      <MoneyAmount :cents="p.amountCents" class="w-24" />
                      <span class="text-muted">{{ t('resources.covers', { months: t('resources.monthsCount', p.months), until: date(addMonths(p.paidOn, p.months)) }) }}</span>
                      <Button :class="iconBtn" :aria-label="t('resources.deletePayment', { date: date(p.paidOn) })" @click="removePayment(r, p.id, p.paidOn)">
                        <Trash2Icon aria-hidden="true" class="size-3.5" />
                      </Button>
                    </li>
                  </ul>
                  <Button :class="[btn, 'mt-2 text-muted']" @click="removeResource(r)">
                    <Trash2Icon aria-hidden="true" class="size-3.5" />{{ t('resources.delete') }}
                  </Button>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </div>

    <ProjectsResourceDialog v-model:open="resourceOpen" :project-id="projectId" :resource="editing" :today="today" @saved="refresh()" />
    <ProjectsPaymentDialog v-model:open="paymentOpen" :project-id="projectId" :resource="renewing" :today="today" @saved="refresh()" />

    <Dialog :open="!!deactivating" @open-change="(v: boolean) => !v && (deactivating = null)">
      <DialogBackdrop class="fixed inset-0 bg-bg/60" />
      <DialogContent class="fixed top-1/4 left-1/2 w-96 -translate-x-1/2 rounded-lg border border-line-strong bg-panel p-4 text-[13px] text-text shadow-lg">
        <form class="flex flex-col gap-3" novalidate @submit.prevent="confirmDeactivate">
          <div class="flex flex-col gap-1">
            <DialogTitle class="font-semibold">
              {{ t('resources.deactivateTitle', { name: deactivating?.name ?? '' }) }}
            </DialogTitle>
            <DialogDescription class="text-muted">
              {{ t('resources.deactivateDescription') }}
            </DialogDescription>
          </div>
          <Field class="flex flex-col gap-1">
            <FieldLabel class="text-muted">
              {{ t('resources.deactivatedOnLabel') }}
            </FieldLabel>
            <Input v-model="deactivateOn" type="date" name="deactivatedOn" required :class="[ring, 'rounded-md border border-line-strong bg-bg px-2 py-1.5']" />
          </Field>
          <div class="flex justify-end gap-2">
            <DialogClose type="button" :class="[ring, 'rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover']">
              {{ t('common.cancel') }}
            </DialogClose>
            <Button type="submit" :class="[ring, 'rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-panel']">
              {{ t('resources.deactivate') }}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>

    <AlertDialog :controller="confirm.controller">
      <AlertDialogBackdrop class="fixed inset-0 bg-bg/60" />
      <ConfirmContent v-slot="{ state }" class="fixed top-1/4 left-1/2 w-96 -translate-x-1/2 rounded-lg border border-line-strong bg-panel p-4 text-[13px] text-text shadow-lg">
        <AlertDialogTitle class="font-semibold">
          {{ state.payload?.title }}
        </AlertDialogTitle>
        <AlertDialogDescription class="mt-1 text-muted">
          {{ t('resources.deleteDescription') }}
        </AlertDialogDescription>
        <div class="mt-3 flex justify-end gap-2">
          <AlertDialogClose :class="[ring, 'rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover']">
            {{ t('common.cancel') }}
          </AlertDialogClose>
          <AlertDialogClose value="confirm" :class="[ring, 'rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc']">
            {{ t('resources.confirmDelete') }}
          </AlertDialogClose>
        </div>
      </ConfirmContent>
    </AlertDialog>
  </div>
</template>
