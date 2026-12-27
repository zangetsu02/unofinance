<script setup lang="ts">
import { ArrowDownToLineIcon, ArrowRightIcon, ArrowUpFromLineIcon, CircleAlertIcon, PencilIcon, PlusIcon, Trash2Icon } from '@lucide/vue'
import { AlertDialog, AlertDialogBackdrop, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, createConfirm } from '@ui-sdk/vue/alert-dialog'
import { addMonths, monthOf } from '#shared/project-math'
import { formatDate, type AppLocale } from '#shared/format'
import { keyParts, shortcutKey } from '#shared/shortcuts'
import type { Account, Jar, Txn } from '#shared/personal-types'

const RECENT = 20

const route = useRoute()
const { t, locale } = useI18n()
useLastContext().value = '/personal'
const id = computed(() => route.params.accountId as string)
// No single-account endpoint: the list is small and shared with the accounts page.
const { data: accounts, refresh: refreshAccounts } = await useFetch<Account[]>('/api/accounts', { key: 'accounts', default: () => [] })
const account = computed(() => accounts.value.find(a => a.id === id.value))
if (!account.value) throw createError({ statusCode: 404, statusMessage: t('accounts.notFound'), fatal: true })
useHead({ title: () => `${account.value?.name} · ${t('personalNav.accounts')} · UnoFinance` })

const today = useToday()
const { data: jars, refresh: refreshJars } = await useFetch<Jar[]>('/api/jars', { query: { accountId: id }, default: () => [] })
// Movements are listed by month: this month and the previous one cover the recent ones.
const month = monthOf(today.value)
const { data: thisMonth } = await useFetch<Txn[]>('/api/transactions', { query: { accountId: id, month }, default: () => [] })
const { data: lastMonth } = await useFetch<Txn[]>('/api/transactions', { query: { accountId: id, month: monthOf(addMonths(`${month}-01`, -1)) }, default: () => [] })
const recent = computed(() => [...thisMonth.value, ...lastMonth.value].slice(0, RECENT))
const date = (iso: string) => formatDate(iso, locale.value as AppLocale)

const accountOpen = ref(false)
const editingJar = ref<Jar | null>(null)
const jarOpen = ref(false)
const moving = ref<Jar | null>(null)
const direction = ref<'deposit' | 'withdraw'>('deposit')
const moveOpen = ref(false)
const failed = ref(false)

const findJar = (jarId: string) => jars.value.find(j => j.id === jarId) ?? null
function openJar(jar: Jar | null) {
  editingJar.value = jar
  jarOpen.value = true
}
function move(jar: Jar, to: 'deposit' | 'withdraw') {
  moving.value = jar
  direction.value = to
  moveOpen.value = true
}
const { highlighted } = useListShortcuts({ onCreate: () => openJar(null), items: jars, onOpen: jarId => move(findJar(jarId)!, 'deposit'), onEdit: jarId => openJar(findJar(jarId)) })
// A jar move changes the account's allocated and available amounts too.
const saved = () => Promise.all([refreshJars(), refreshAccounts()])

const confirm = createConfirm<{ title: string }>()
const ConfirmContent = AlertDialogContent<{ title: string }>
async function removeJar(jar: Jar) {
  if (!await confirm({ title: t('jars.deleteTitle', { name: jar.name }) })) return
  failed.value = false
  try {
    await $fetch(`/api/jars/${jar.id}`, { method: 'DELETE' })
    await saved()
  } catch {
    failed.value = true
  }
}

const createKey = keyParts(shortcutKey('create')).join(' ')
const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const btn = `${ring} inline-flex items-center gap-1 rounded-md border border-line-strong bg-panel px-2 py-0.5 hover:bg-hover`
const iconBtn = `${ring} grid size-7 place-items-center rounded-md text-muted hover:bg-hover hover:text-text`
const card = 'flex flex-col gap-1 rounded-lg border border-line bg-panel px-4 py-3'
const heading = 'mb-2 text-[11.5px] font-medium text-faint'
</script>

<template>
  <div>
    <AppHeader :context="t('personalNav.accounts')" :page="account!.name">
      <Button :class="[btn, 'ml-auto py-1 font-semibold']" @click="accountOpen = true">
        <PencilIcon aria-hidden="true" class="size-3.5" />{{ t('accounts.edit') }}
      </Button>
      <Button :class="[ring, 'flex items-center gap-2 rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-bg']" @click="openJar(null)">
        <PlusIcon aria-hidden="true" class="size-3.5" />{{ t('jars.new') }}
        <kbd class="rounded border border-current/35 px-1 text-[11px] leading-none opacity-80">{{ createKey }}</kbd>
      </Button>
    </AppHeader>

    <div class="flex max-w-[1180px] flex-col gap-6 p-5">
      <section class="grid grid-cols-3 gap-3">
        <div :class="card">
          <span class="text-muted">{{ t('accounts.balance') }} · {{ t(`accounts.kinds.${account!.kind}`) }}</span>
          <MoneyAmount :cents="account!.balanceCents" tone="auto" class="text-xl font-semibold" />
        </div>
        <div :class="card">
          <span class="text-muted">{{ t('accounts.allocated') }}</span>
          <MoneyAmount :cents="account!.allocatedCents" class="text-xl font-semibold" />
        </div>
        <div :class="card">
          <span class="text-muted">{{ t('accounts.available') }}</span>
          <MoneyAmount :cents="account!.availableCents" class="text-xl font-semibold" />
          <span v-if="account!.overAllocated" class="flex items-center gap-1.5 text-warn">
            <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('accounts.overAllocated') }}
          </span>
        </div>
      </section>

      <section>
        <h2 :class="heading">
          {{ t('jars.title') }}
        </h2>
        <p v-if="failed" role="alert" class="mb-2 text-warn">
          {{ t('jars.deleteFailed') }}
        </p>
        <div v-if="!jars.length" class="flex flex-col items-start gap-3 rounded-lg border border-line bg-panel p-5 text-muted">
          <p>{{ t('jars.empty') }}</p>
          <Button :class="[btn, 'py-1 font-semibold text-text']" @click="openJar(null)">
            {{ t('jars.new') }}
          </Button>
        </div>
        <ul v-else class="overflow-hidden rounded-lg border border-line bg-panel">
          <li
            v-for="(j, i) in jars"
            :key="j.id"
            :data-highlighted="i === highlighted ? '' : undefined"
            class="flex items-center gap-4 border-t border-line px-3.5 py-2.5 first:border-t-0 hover:bg-hover data-highlighted:bg-acc-soft data-highlighted:shadow-[inset_2px_0_0_var(--acc)]"
            @mouseenter="highlighted = i"
          >
            <div class="flex min-w-0 grow flex-col gap-1.5">
              <div class="flex items-baseline gap-2">
                <span class="truncate font-medium">{{ j.name }}</span>
                <MoneyAmount :cents="j.balanceCents" class="ml-auto font-semibold" />
                <span v-if="j.targetCents" class="text-muted">{{ t('jars.of') }} <MoneyAmount :cents="j.targetCents" /></span>
              </div>
              <Meter v-if="j.targetCents" :value="j.balanceCents" :max="j.targetCents" :locale="locale" :aria-label="t('jars.progressLabel', { name: j.name })" class="flex items-center gap-2">
                <MeterTrack class="h-1.5 grow overflow-hidden rounded-full bg-raise">
                  <MeterIndicator class="h-full rounded-full bg-acc" />
                </MeterTrack>
                <MeterValue class="num w-10 text-right text-muted" />
              </Meter>
              <span class="text-muted">
                <template v-if="j.targetOn">{{ t('jars.byDate', { date: date(j.targetOn) }) }}</template>
                <template v-else-if="!j.targetCents">{{ t('jars.noTarget') }}</template>
              </span>
            </div>
            <div class="flex shrink-0 items-center gap-1.5">
              <Button :class="btn" @click="move(j, 'deposit')">
                <ArrowDownToLineIcon aria-hidden="true" class="size-3.5" />{{ t('jars.deposit') }}
              </Button>
              <Button :class="btn" @click="move(j, 'withdraw')">
                <ArrowUpFromLineIcon aria-hidden="true" class="size-3.5" />{{ t('jars.withdraw') }}
              </Button>
              <Button :class="iconBtn" :aria-label="t('jars.editOf', { name: j.name })" :title="t('jars.edit')" @click="openJar(j)">
                <PencilIcon aria-hidden="true" class="size-3.5" />
              </Button>
              <Button :class="iconBtn" :aria-label="t('jars.deleteOf', { name: j.name })" :title="t('jars.delete')" @click="removeJar(j)">
                <Trash2Icon aria-hidden="true" class="size-3.5" />
              </Button>
            </div>
          </li>
        </ul>
      </section>

      <section>
        <div class="flex items-baseline">
          <h2 :class="heading">
            {{ t('accounts.recent') }}
          </h2>
          <NuxtLink :to="{ path: '/personal/transactions', query: { accountId: id } }" :class="[ring, 'ml-auto inline-flex items-center gap-1 rounded text-muted hover:text-text']">
            {{ t('accounts.allMovements') }}<ArrowRightIcon aria-hidden="true" class="size-3.5" />
          </NuxtLink>
        </div>
        <p v-if="!recent.length" class="rounded-lg border border-line bg-panel p-5 text-muted">
          {{ t('accounts.noRecent') }}
        </p>
        <table v-else class="w-full border-collapse overflow-hidden rounded-lg border border-line bg-panel">
          <thead>
            <tr class="text-left text-[11.5px] text-faint">
              <th class="px-3.5 py-1.5 font-medium">
                {{ t('accounts.date') }}
              </th>
              <th class="px-3.5 py-1.5 font-medium">
                {{ t('accounts.description') }}
              </th>
              <th class="px-3.5 py-1.5 text-right font-medium">
                {{ t('accounts.amount') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="x in recent" :key="x.id" class="border-t border-line">
              <td class="num px-3.5 py-1.5 whitespace-nowrap text-muted">
                {{ date(x.bookedOn) }}
              </td>
              <td class="max-w-0 truncate px-3.5 py-1.5" :title="x.description">
                {{ x.description }}
              </td>
              <td class="px-3.5 py-1.5 text-right">
                <MoneyAmount :cents="x.amountCents" tone="auto" />
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>

    <PersonalAccountDialog v-model:open="accountOpen" :account="account!" @saved="refreshAccounts()" />
    <PersonalJarDialog v-model:open="jarOpen" :account-id="id" :jar="editingJar" @saved="saved" />
    <PersonalJarMoveDialog v-model:open="moveOpen" :jar="moving" :direction="direction" :today="today" @saved="saved" />

    <AlertDialog :controller="confirm.controller">
      <AlertDialogBackdrop class="fixed inset-0 bg-bg/60" />
      <ConfirmContent v-slot="{ state }" class="fixed top-1/4 left-1/2 w-96 -translate-x-1/2 rounded-lg border border-line-strong bg-panel p-4 text-[13px] text-text shadow-lg">
          <AlertDialogTitle class="font-semibold">
            {{ state.payload?.title }}
          </AlertDialogTitle>
          <AlertDialogDescription class="mt-1 text-muted">
            {{ t('jars.deleteText') }}
          </AlertDialogDescription>
          <div class="mt-3 flex justify-end gap-2">
            <AlertDialogClose :class="[ring, 'rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover']">
              {{ t('common.cancel') }}
            </AlertDialogClose>
            <AlertDialogClose value="confirm" :class="[ring, 'rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc']">
              {{ t('jars.delete') }}
            </AlertDialogClose>
          </div>
      </ConfirmContent>
    </AlertDialog>
  </div>
</template>
