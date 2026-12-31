<script setup lang="ts">
import { CheckIcon, CircleAlertIcon, HistoryIcon, MinusIcon, Undo2Icon, UploadIcon } from '@lucide/vue'
import { AlertDialog, AlertDialogBackdrop, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, createConfirm } from '@ui-sdk/vue/alert-dialog'
import { Checkbox, CheckboxGroup, CheckboxIndicator } from '@ui-sdk/vue/checkbox'
import { decodeCsv, guessOptions, mapRows } from '#shared/csv'
import { formatDate, type AppLocale } from '#shared/format'
import { DATE_FORMATS, type Account, type Category, type ImportTemplate, type ImportTemplateOptions, type ParsedRow, type RowError } from '#shared/personal-types'
import { categoryLabels, openingForAvailable, txnTitle } from '#shared/ledger'

// `replaces` is set in PayPal mode: the account's movement this row will rename.
type PreviewRow = ParsedRow & { duplicate: boolean, categoryId: string | null, replaces?: { bookedOn: string, description: string } }
type PaypalPreview = { matched: (ParsedRow & { txn: { bookedOn: string, description: string }, categoryId: string | null })[], unmatched: ParsedRow[], errors: RowError[] }
type ImportRecord = { id: string, accountId: string, fileName: string, rowCount: number, createdAt: string }
type ImportResult = { import: ImportRecord, created: number, proposedTransfers: number, matchedBills: number }

const MAX_BYTES = 5 * 1024 * 1024 // the server refuses decoded text over 5 MB characters
const NEW = 'new'
const STEPS = ['file', 'mapping', 'preview', 'done'] as const
// Italian bank exports: `;`, `1.234,56`, day first.
const defaultOptions = (): ImportTemplateOptions => ({
  delimiter: ';', skipRows: 0, hasHeader: true, numberFormat: 'comma', dateFormat: 'DD/MM/YYYY', sign: 'signed',
  columns: { date: 0, description: 1, amount: 2 }
})

useLastContext().value = '/personal'
const { t, locale } = useI18n()
useHead({ title: () => `${t('personalNav.import')} · ${t('common.personalFinance')} · UnoFinance` })
const route = useRoute()

const { data: accounts, refresh: refreshAccounts } = await useFetch<Account[]>('/api/accounts', { key: 'accounts', default: () => [] })
const { data: templates, refresh: refreshTemplates } = await useFetch<ImportTemplate[]>('/api/import-templates', { default: () => [] })
const { data: categories } = await useFetch<Category[]>('/api/categories', { key: 'categories', default: () => [] })

const step = ref<typeof STEPS[number]>('file')
const accountId = ref<string | null>((route.query.accountId as string | undefined) ?? accounts.value[0]?.id ?? null)
const templateId = ref<string | null>(NEW)
const options = ref(defaultOptions())
const file = ref<{ name: string, text: string, encoding: string } | null>(null)
const error = ref('')
const pending = ref(false)

const paypal = computed(() => options.value.mode === 'paypal')
const kindItems = computed(() => (['movements', 'paypal'] as const).map(v => ({ value: v, label: t(`import.fileKinds.${v}`) })))
const accountItems = computed(() => accounts.value.map(a => ({ value: a.id, label: a.name })))
const templateItems = computed(() => [{ value: NEW, label: t('import.newTemplate') }, ...templates.value.map(tp => ({ value: tp.id, label: tp.name }))])
// A saved template wins; otherwise the file is read for a best guess, which the user checks in the next step.
const startingOptions = () => {
  const saved = templates.value.find(tp => tp.id === templateId.value)
  return saved ? structuredClone(toRaw(saved.options)) : file.value ? guessOptions(file.value.text) : defaultOptions()
}
watch(templateId, () => (options.value = startingOptions()))

async function chooseFile(files: File[]) {
  const f = files[0]
  file.value = f ? { name: f.name, ...decodeCsv(new Uint8Array(await f.arrayBuffer())) } : null
  options.value = startingOptions()
  error.value = ''
}

// Preview
const preview = ref<{ rows: PreviewRow[], errors: RowError[], unmatched: ParsedRow[] }>({ rows: [], errors: [], unmatched: [] })
const selected = ref<string[]>([])
const selectedRows = computed(() => preview.value.rows.filter(r => selected.value.includes(String(r.line))))
const inflowCents = computed(() => selectedRows.value.reduce((s, r) => s + Math.max(r.amountCents, 0), 0))
const outflowCents = computed(() => selectedRows.value.reduce((s, r) => s + Math.min(r.amountCents, 0), 0))
// Errors of one kind read as one line; when another number or date format would read those rows, offer it.
const errorGroups = computed(() => {
  const by = new Map<RowError['reason'], number[]>()
  for (const e of preview.value.errors) by.set(e.reason, [...by.get(e.reason) ?? [], e.line])
  return [...by].map(([reason, lines]) => ({ reason, lines }))
})
const formatFix = computed<Partial<ImportTemplateOptions> | null>(() => {
  if (!file.value || !preview.value.errors.length) return null
  const failing = (o: ImportTemplateOptions) => mapRows(file.value!.text, o).errors.length
  const now = failing(options.value)
  const tries: Partial<ImportTemplateOptions>[] = [
    { numberFormat: options.value.numberFormat === 'comma' ? 'dot' : 'comma' },
    ...DATE_FORMATS.filter(f => f !== options.value.dateFormat).map(dateFormat => ({ dateFormat }))
  ]
  return tries.map(fix => ({ fix, n: failing({ ...options.value, ...fix }) })).filter(x => x.n < now).sort((a, b) => a.n - b.n)[0]?.fix ?? null
})
const fixLabel = (fix: Partial<ImportTemplateOptions>) => fix.numberFormat ? t(`import.numberFormats.${fix.numberFormat}`) : fix.dateFormat!
function applyFix() {
  options.value = { ...options.value, ...formatFix.value }
  loadPreview()
}
const labels = computed(() => categoryLabels(categories.value))
const categoryName = (id: string | null) => (id ? labels.value.get(id) : undefined)
const byId = computed(() => new Map(categories.value.map(c => [c.id, c])))

async function run(fn: () => Promise<void>, failKey = 'import.failed') {
  if (pending.value) return
  pending.value = true
  error.value = ''
  try {
    await fn()
  } catch (e) {
    error.value = t((e as { statusCode?: number }).statusCode === 413 ? 'import.tooLarge' : failKey)
  } finally {
    pending.value = false
  }
}

const templateName = ref('')
const saveTemplate = () => run(async () => {
  const saved = await $fetch<ImportTemplate>('/api/import-templates', { method: 'POST', body: { name: templateName.value.trim(), options: options.value } })
  await refreshTemplates()
  templateId.value = saved.id
  templateName.value = ''
}, 'import.templateFailed')
const loadPreview = () => run(async () => {
  const body = { accountId: accountId.value, options: options.value, text: file.value!.text }
  if (paypal.value) {
    const p = await $fetch<PaypalPreview>('/api/imports/paypal/preview', { method: 'POST', body })
    preview.value = { rows: p.matched.map(m => ({ ...m, duplicate: false, replaces: m.txn })), errors: p.errors, unmatched: p.unmatched }
  } else preview.value = { ...await $fetch<{ rows: PreviewRow[], errors: RowError[] }>('/api/imports/preview', { method: 'POST', body }), unmatched: [] }
  // Rows already in the account start unchecked; the user may still import them.
  selected.value = preview.value.rows.filter(r => !r.duplicate).map(r => String(r.line))
  step.value = 'preview'
})

const result = ref<ImportResult | null>(null)
const renamed = ref<number | null>(null)
const confirmImport = () => run(async () => {
  if (paypal.value) {
    const r = await $fetch<{ updated: number }>('/api/imports/paypal', {
      method: 'POST', body: { accountId: accountId.value, options: options.value, text: file.value!.text, lines: selectedRows.value.map(r => r.line) }
    })
    renamed.value = r.updated
    step.value = 'done'
    return
  }
  result.value = await $fetch<ImportResult>('/api/imports', {
    method: 'POST',
    body: { accountId: accountId.value, templateId: templateId.value === NEW ? null : templateId.value, fileName: file.value!.name, options: options.value, text: file.value!.text, lines: selectedRows.value.map(r => r.line) }
  })
  step.value = 'done'
  await Promise.all([refreshHistory(), refreshAccounts()])
})

// After an import the app's balance should match the bank's; when it does not, the opening balance absorbs the gap.
const imported = computed(() => accounts.value.find(a => a.id === result.value?.import.accountId))
const bankCents = ref<number | null>(null)
const aligned = ref(false)
// shortcut: a positive bank figure only, as MoneyInput has no sign; a negative card balance is set from the account dialog.
const align = () => run(async () => {
  const a = imported.value!
  await $fetch(`/api/accounts/${a.id}`, { method: 'PATCH', body: { name: a.name, kind: a.kind, openingCents: openingForAvailable(a, bankCents.value ?? 0) } })
  await refreshAccounts()
  aligned.value = true
}, 'import.alignFailed')

function restart() {
  file.value = null
  result.value = null
  renamed.value = null
  bankCents.value = null
  aligned.value = false
  step.value = 'file'
}

// History and undo
const { data: history, refresh: refreshHistory } = await useFetch<ImportRecord[]>('/api/imports', { query: { accountId: computed(() => accountId.value ?? undefined) }, default: () => [] })
const accountName = (id: string) => accounts.value.find(a => a.id === id)?.name ?? ''
const date = (iso: string) => formatDate(iso, locale.value as AppLocale)
const confirm = createConfirm<{ title: string, text: string }>()
const ConfirmContent = AlertDialogContent<{ title: string, text: string }>
const undoFailed = ref(false)
async function undo(record: ImportRecord) {
  if (!await confirm({ title: t('import.undoTitle', { file: record.fileName }), text: t('import.undoText', record.rowCount) })) return
  undoFailed.value = false
  try {
    await $fetch(`/api/imports/${record.id}`, { method: 'DELETE' })
    await Promise.all([refreshHistory(), refreshAccounts()])
  } catch {
    undoFailed.value = true
  }
}

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const btn = `${ring} inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover disabled:opacity-60`
const primary = `${ring} inline-flex items-center gap-1.5 rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:opacity-60`
const card = 'flex flex-col gap-4 card p-4'
const th = 'px-3 py-1.5 font-medium'
const warn = 'flex items-center gap-1.5 text-warn'
const seg = {
  root: 'relative inline-flex w-fit isolate rounded-md border border-line bg-panel p-0.5',
  indicator: 'absolute -z-10 rounded bg-hover top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) w-(--segmented-control-indicator-width) h-(--segmented-control-indicator-height)',
  item: 'rounded border border-transparent px-3 py-1 text-muted outline-none focus-visible:ring-2 focus-visible:ring-acc data-[checked]:border-line-strong data-[checked]:font-semibold data-[checked]:text-text'
}
const box = `${ring} grid size-4 place-items-center rounded border border-line-strong bg-bg data-checked:border-acc data-checked:bg-acc data-indeterminate:border-acc data-indeterminate:bg-acc text-on-acc`
</script>

<template>
  <div>
    <AppHeader :page="t('personalNav.import')" />

    <div class="flex flex-col gap-5 p-5">
      <ol :aria-label="t('import.stepsLabel')" class="flex gap-2 text-muted">
        <li
          v-for="(s, i) in STEPS"
          :key="s"
          :aria-current="s === step ? 'step' : undefined"
          class="flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1 aria-[current=step]:border-line-strong aria-[current=step]:bg-panel aria-[current=step]:font-semibold aria-[current=step]:text-text"
        >
          <span class="num text-faint">{{ i + 1 }}</span>{{ t(`import.steps.${s}`) }}
        </li>
      </ol>

      <p v-if="error" role="alert" :class="warn">
        <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ error }}
      </p>

      <section v-if="step === 'file'" :class="card">
        <p v-if="!accounts.length" class="text-muted">
          {{ t('import.noAccounts') }}
          <NuxtLink to="/personal/accounts" :class="[ring, 'rounded font-semibold text-text underline']">
            {{ t('personalNav.accounts') }}
          </NuxtLink>
        </p>
        <div class="flex flex-wrap items-end gap-4">
          <SelectField v-model="accountId" :label="t('import.account')" :items="accountItems" :placeholder="t('import.chooseAccount')" />
          <SelectField v-model="templateId" :label="t('import.template')" :items="templateItems" />
          <div class="flex flex-col gap-1">
            <span id="import-kind" class="text-muted">{{ t('import.fileKind') }}</span>
            <SegmentedControl aria-labelledby="import-kind" :class="seg.root" :value="options.mode ?? 'movements'" @value-change="(v: string | null) => v && (options = { ...options, mode: v as 'movements' | 'paypal' })">
              <SegmentedControlIndicator :class="seg.indicator" />
              <SegmentedControlItem v-for="k in kindItems" :key="k.value" :value="k.value" :class="seg.item">
                {{ k.label }}
              </SegmentedControlItem>
            </SegmentedControl>
          </div>
        </div>
        <p v-if="paypal" class="text-muted">
          {{ t('import.paypalHint') }}
        </p>
        <FileInput accept=".csv,text/csv,text/plain" :max-size="MAX_BYTES" @value-change="chooseFile" @reject="error = t('import.tooLarge')">
          <FileInputDropzone class="flex flex-col items-start gap-2 rounded-lg border border-dashed border-line-strong bg-bg p-4 text-muted data-dragging:border-acc">
            <p class="flex items-center gap-2">
              <UploadIcon aria-hidden="true" class="size-4" />{{ t(paypal ? 'import.dropPaypal' : 'import.drop') }}
            </p>
            <FileInputTrigger :class="btn">
              {{ t('import.chooseFile') }}
            </FileInputTrigger>
            <p v-if="file" class="text-text">
              {{ t('import.fileInfo', { name: file.name, encoding: file.encoding }) }}
            </p>
          </FileInputDropzone>
        </FileInput>
        <div class="flex justify-end">
          <Button :class="primary" :disabled="!file || !accountId" @click="step = 'mapping'">
            {{ t('import.next') }}
          </Button>
        </div>
      </section>

      <section v-else-if="step === 'mapping'" :class="card">
        <p v-if="templateId === NEW" class="text-muted">
          {{ t('import.guessed') }}
        </p>
        <PersonalTemplateForm v-model:options="options" :text="file!.text" />
        <form class="flex flex-wrap items-end gap-2" @submit.prevent="saveTemplate">
          <Field class="flex flex-col gap-1">
            <FieldLabel class="text-muted">
              {{ t('import.templateName') }}
            </FieldLabel>
            <Input v-model="templateName" autocomplete="off" maxlength="60" :class="[ring, 'rounded-md border border-line-strong bg-bg px-2 py-1.5']" />
          </Field>
          <Button type="submit" :class="btn" :disabled="pending || !templateName.trim()">
            {{ t('import.saveTemplate') }}
          </Button>
        </form>
        <div class="flex justify-between">
          <Button :class="btn" @click="step = 'file'">
            {{ t('import.back') }}
          </Button>
          <Button :class="primary" :disabled="pending" @click="loadPreview">
            {{ t('import.toPreview') }}
          </Button>
        </div>
      </section>

      <section v-else-if="step === 'preview'" :class="card">
        <div v-if="preview.errors.length" class="flex flex-col gap-1">
          <p :class="warn">
            <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('import.errorsTitle', preview.errors.length) }}
          </p>
          <ul class="ml-5 list-disc text-muted">
            <li v-for="g in errorGroups" :key="g.reason">
              {{ t('import.errorGroup', { n: g.lines.length, reason: t(`import.reasons.${g.reason}`), lines: g.lines.slice(0, 8).join(', ') + (g.lines.length > 8 ? '…' : '') }, g.lines.length) }}
            </li>
          </ul>
          <p v-if="formatFix" class="flex flex-wrap items-center gap-2">
            {{ t('import.fixHint', { format: fixLabel(formatFix) }) }}
            <Button :class="btn" @click="applyFix">
              {{ t('import.fixApply', { format: fixLabel(formatFix) }) }}
            </Button>
          </p>
        </div>
        <p v-if="!preview.rows.length" class="text-muted">
          {{ t(paypal ? 'import.paypalNoRows' : 'import.noRows') }}
        </p>
        <CheckboxGroup v-else v-model:value="selected" :all-values="preview.rows.map(r => String(r.line))" class="overflow-x-auto rounded-lg border border-line">
          <table class="w-full border-collapse">
            <caption class="sr-only">
              {{ t('import.steps.preview') }}
            </caption>
            <thead>
              <tr class="text-left text-meta text-faint">
                <th :class="[th, 'w-0']">
                  <Checkbox :aria-label="t('import.selectAll')" parent :class="box">
                    <CheckboxIndicator v-slot="{ state }">
                      <MinusIcon v-if="state.indeterminate" aria-hidden="true" class="size-3" />
                      <CheckIcon v-else aria-hidden="true" class="size-3" />
                    </CheckboxIndicator>
                  </Checkbox>
                </th>
                <th :class="th">
                  {{ t('import.date') }}
                </th>
                <th :class="th">
                  {{ t('import.description') }}
                </th>
                <th :class="th">
                  {{ t('import.category') }}
                </th>
                <th :class="[th, 'text-right']">
                  {{ t('import.amount') }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in preview.rows" :key="r.line" class="border-t border-line">
                <td class="px-3 py-1.5">
                  <Checkbox :value="String(r.line)" :aria-label="t('import.selectRow', { line: r.line })" :class="box">
                    <CheckboxIndicator>
                      <CheckIcon aria-hidden="true" class="size-3" />
                    </CheckboxIndicator>
                  </Checkbox>
                </td>
                <td class="px-3 py-1.5 whitespace-nowrap text-muted">
                  {{ date(r.bookedOn) }}
                </td>
                <td class="px-3 py-1.5">
                  {{ txnTitle(r) }}
                  <span v-if="r.replaces" class="block text-meta text-muted">{{ t('import.replaces', { description: r.replaces.description, date: date(r.replaces.bookedOn) }) }}</span>
                  <span v-if="r.duplicate" class="ml-2 inline-flex items-center gap-1 rounded border border-warn/40 bg-warn/10 px-1.5 text-[11px] whitespace-nowrap text-warn">
                    <CircleAlertIcon aria-hidden="true" class="size-3" />{{ t('import.duplicate') }}
                  </span>
                </td>
                <td class="px-3 py-1.5">
                  <PersonalCategoryBadge v-if="r.categoryId && byId.get(r.categoryId)" :category="byId.get(r.categoryId)!" :label="categoryName(r.categoryId)" />
                </td>
                <td class="px-3 py-1.5 text-right">
                  <MoneyAmount :cents="r.amountCents" tone="auto" />
                </td>
              </tr>
            </tbody>
          </table>
        </CheckboxGroup>
        <p class="flex flex-wrap gap-4 text-muted">
          <span>{{ t('import.selected', { n: selectedRows.length, total: preview.rows.length }) }}</span>
          <template v-if="!paypal">
            <span>{{ t('import.inflow') }} <MoneyAmount :cents="inflowCents" tone="auto" /></span>
            <span>{{ t('import.outflow') }} <MoneyAmount :cents="outflowCents" tone="auto" /></span>
          </template>
        </p>
        <div v-if="preview.unmatched.length" class="flex flex-col gap-1">
          <p class="font-medium">
            {{ t('import.unmatchedTitle', preview.unmatched.length) }}
          </p>
          <p class="text-muted">
            {{ t('import.unmatchedHint') }}
          </p>
          <ul class="mt-1 flex flex-col">
            <li v-for="u in preview.unmatched" :key="u.line" class="flex gap-3 border-t border-line py-1.5">
              <span class="w-20 text-muted">{{ date(u.bookedOn) }}</span>
              <span class="grow">{{ txnTitle(u) }}</span>
              <MoneyAmount :cents="u.amountCents" tone="auto" />
            </li>
          </ul>
        </div>
        <div class="flex justify-between">
          <Button :class="btn" @click="step = 'mapping'">
            {{ t('import.back') }}
          </Button>
          <Button :class="primary" :disabled="pending || !selectedRows.length" @click="confirmImport">
            {{ t(paypal ? 'import.confirmPaypal' : 'import.confirm', selectedRows.length) }}
          </Button>
        </div>
      </section>

      <section v-else-if="renamed !== null" :class="card">
        <p class="font-semibold">
          {{ t('import.renamed', renamed) }}
        </p>
        <div class="flex flex-wrap gap-2">
          <NuxtLink :to="`/personal/transactions?accountId=${accountId}`" :class="primary">
            {{ t('import.toMovements') }}
          </NuxtLink>
          <Button :class="btn" @click="restart">
            {{ t('import.again') }}
          </Button>
        </div>
      </section>

      <section v-else-if="result" :class="card">
        <ul class="flex flex-col gap-1">
          <li class="font-semibold">
            {{ t('import.created', result.created) }}
          </li>
          <li>{{ t('import.proposedTransfers', result.proposedTransfers) }}</li>
          <li>{{ t('import.matchedBills', result.matchedBills) }}</li>
        </ul>
        <div class="flex flex-wrap gap-2">
          <NuxtLink :to="`/personal/transactions?accountId=${result.import.accountId}`" :class="primary">
            {{ t('import.toMovements') }}
          </NuxtLink>
          <NuxtLink v-if="result.proposedTransfers" to="/personal/transfers" :class="btn">
            {{ t('import.toTransfers') }}
          </NuxtLink>
          <Button :class="btn" @click="restart">
            {{ t('import.again') }}
          </Button>
        </div>
        <form v-if="imported" class="flex flex-col gap-2 border-t border-line pt-4" @submit.prevent="align">
          <p class="text-muted">
            {{ t('import.checkBalance', { account: imported.name }) }} <MoneyAmount :cents="imported.availableCents" class="font-semibold text-text" />
          </p>
          <div class="flex flex-wrap items-end gap-2">
            <MoneyInput v-model="bankCents" :label="t('accounts.availableToday')" name="bankCents" />
            <Button type="submit" :class="btn" :disabled="pending || bankCents === null">
              {{ t('import.align') }}
            </Button>
          </div>
          <p v-if="aligned" role="status" class="flex items-center gap-1.5 text-pos">
            <CheckIcon aria-hidden="true" class="size-3.5" />{{ t('import.aligned') }}
          </p>
        </form>
      </section>

      <section class="flex flex-col gap-2">
        <h2 class="text-section text-text">
          {{ t('import.history') }}
        </h2>
        <p v-if="undoFailed" role="alert" :class="warn">
          <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('import.undoFailed') }}
        </p>
        <EmptyState v-if="!history.length" class="card" :icon="HistoryIcon" :title="t('import.noHistory')" />
        <ul v-else class="overflow-hidden card">
          <li v-for="h in history" :key="h.id" class="flex items-center gap-3 border-t border-line px-3.5 py-2 first:border-t-0">
            <span class="font-medium">{{ h.fileName }}</span>
            <span class="text-muted">{{ accountName(h.accountId) }}</span>
            <span class="text-muted">{{ date(h.createdAt) }}</span>
            <span class="num ml-auto text-muted">{{ t('import.rows', h.rowCount) }}</span>
            <Button :class="btn" :aria-label="t('import.undoOf', { file: h.fileName })" @click="undo(h)">
              <Undo2Icon aria-hidden="true" class="size-3.5" />{{ t('import.undo') }}
            </Button>
          </li>
        </ul>
      </section>
    </div>

    <AlertDialog :controller="confirm.controller">
      <AlertDialogBackdrop class="fixed inset-0 bg-bg/60" />
      <ConfirmContent v-slot="{ state }" class="fixed top-1/4 left-1/2 w-96 -translate-x-1/2 rounded-lg border border-line-strong bg-panel p-4 text-sm text-text shadow-lg">
        <AlertDialogTitle class="font-semibold">
          {{ state.payload?.title }}
        </AlertDialogTitle>
        <AlertDialogDescription class="mt-1 text-muted">
          {{ state.payload?.text }}
        </AlertDialogDescription>
        <div class="mt-3 flex justify-end gap-2">
          <AlertDialogClose :class="btn">
            {{ t('common.cancel') }}
          </AlertDialogClose>
          <AlertDialogClose value="confirm" :class="primary">
            {{ t('import.undo') }}
          </AlertDialogClose>
        </div>
      </ConfirmContent>
    </AlertDialog>
  </div>
</template>
