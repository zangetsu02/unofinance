<script setup lang="ts">
import { ArrowDownToLineIcon, ArrowRightIcon, ArrowUpFromLineIcon, CircleAlertIcon, EllipsisIcon, PencilIcon, PlusIcon, RefreshCwIcon, Trash2Icon } from '@lucide/vue'
import { AlertDialog, AlertDialogBackdrop, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, createConfirm } from '@ui-sdk/vue/alert-dialog'
import { addMonths, monthOf } from '#shared/project-math'
import { formatDate, type AppLocale } from '#shared/format'
import { keyParts, shortcutKey } from '#shared/shortcuts'
import type { Account, Category, Jar, Txn } from '#shared/personal-types'
import { showsCategory, txnTitle } from '#shared/ledger'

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
const { data: categories } = await useFetch<Category[]>('/api/categories', { key: 'categories', default: () => [] })
const categoryById = computed(() => new Map(categories.value.map(c => [c.id, c])))
const percent = (j: Jar) => new Intl.NumberFormat(locale.value, { style: 'percent', maximumFractionDigits: 0 }).format(Math.min(1, j.balanceCents / j.targetCents!))

const accountOpen = ref(false)
const editingJar = ref<Jar | null>(null)
const jarOpen = ref(false)
const moving = ref<Jar | null>(null)
const direction = ref<'deposit' | 'withdraw' | 'set'>('set')
const moveOpen = ref(false)
const failed = ref(false)

const findJar = (jarId: string) => jars.value.find(j => j.id === jarId) ?? null
function openJar(jar: Jar | null) {
  editingJar.value = jar
  jarOpen.value = true
}
function move(jar: Jar, to: 'deposit' | 'withdraw' | 'set') {
  moving.value = jar
  direction.value = to
  moveOpen.value = true
}
const { highlighted } = useListShortcuts({ onCreate: () => openJar(null), items: jars, onOpen: jarId => move(findJar(jarId)!, 'set'), onEdit: jarId => openJar(findJar(jarId)) })
// A jar move changes the account's allocated and available amounts too.
const saved = () => Promise.all([refreshJars(), refreshAccounts()])

const confirm = createConfirm<{ title: string }>()
const ConfirmContent = AlertDialogContent<{ title: string }>
function onJarAction(jar: Jar, action: string) {
  if (action === 'edit') openJar(jar)
  else if (action === 'delete') removeJar(jar)
  else move(jar, action as 'deposit' | 'withdraw')
}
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
const figure = 'flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 px-4 py-3 sm:block sm:px-5 sm:py-4'
const amount = 'text-base font-semibold sm:mt-1 sm:text-card-lead'
const heading = 'mb-3 text-section text-text'
const menuItem = 'flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-muted outline-none data-highlighted:bg-hover data-highlighted:text-text'
</script>

<template>
  <div>
    <AppHeader :page="account!.name">
      <Button :class="[btn, 'ml-auto py-1 font-semibold']" @click="accountOpen = true">
        <PencilIcon aria-hidden="true" class="size-3.5" />{{ t('accounts.edit') }}
      </Button>
      <Button :class="[ring, 'flex items-center gap-2 rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-bg']" @click="openJar(null)">
        <PlusIcon aria-hidden="true" class="size-3.5" />{{ t('jars.new') }}
        <kbd class="rounded border border-current/35 px-1 text-[11px] leading-none opacity-80">{{ createKey }}</kbd>
      </Button>
    </AppHeader>

    <div class="flex flex-col gap-6 p-5">
      <dl class="card grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div :class="figure">
          <dt class="text-muted">
            {{ t('accounts.balance') }} · {{ t(`accounts.kinds.${account!.kind}`) }}
          </dt>
          <dd :class="amount">
            <MoneyAmount :cents="account!.balanceCents" tone="debt" />
          </dd>
        </div>
        <div :class="figure">
          <dt class="text-muted">
            {{ t('accounts.allocated') }}
          </dt>
          <dd :class="amount">
            <MoneyAmount :cents="account!.allocatedCents" />
          </dd>
        </div>
        <div :class="figure">
          <dt class="text-muted">
            {{ t('accounts.available') }}
          </dt>
          <dd :class="amount">
            <MoneyAmount :cents="account!.availableCents" />
          </dd>
          <dd v-if="account!.overAllocated" class="flex items-center gap-1.5 text-warn">
            <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('accounts.overAllocated') }}
          </dd>
        </div>
      </dl>

      <section>
        <h2 :class="heading">
          {{ t('jars.title') }}
        </h2>
        <p v-if="failed" role="alert" class="mb-2 text-warn">
          {{ t('jars.deleteFailed') }}
        </p>
        <div v-if="!jars.length" class="flex flex-col items-start gap-3 card p-5 text-muted">
          <p>{{ t('jars.empty') }}</p>
          <Button :class="[btn, 'py-1 font-semibold text-text']" @click="openJar(null)">
            {{ t('jars.new') }}
          </Button>
        </div>
        <ul v-else class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <li
            v-for="(j, i) in jars"
            :key="j.id"
            :data-highlighted="i === highlighted ? '' : undefined"
            class="card flex flex-col gap-3 p-4 data-highlighted:border-line-strong"
            @mouseenter="highlighted = i"
          >
            <div class="flex items-center gap-2">
              <h3 class="min-w-0 grow truncate font-medium">
                {{ j.name }}
              </h3>
              <Menu @action="(a: string) => onJarAction(j, a)">
                <MenuTrigger :class="iconBtn" :aria-label="t('jars.actions', { name: j.name })">
                  <EllipsisIcon aria-hidden="true" class="size-4" />
                </MenuTrigger>
                <MenuContent align="end" class="min-w-44 rounded-lg border border-line-strong bg-panel p-1 text-sm text-text shadow-lg">
                  <MenuItem value="deposit" :class="menuItem">
                    <ArrowDownToLineIcon aria-hidden="true" class="size-3.5" />{{ t('jars.deposit') }}
                  </MenuItem>
                  <MenuItem value="withdraw" :class="menuItem">
                    <ArrowUpFromLineIcon aria-hidden="true" class="size-3.5" />{{ t('jars.withdraw') }}
                  </MenuItem>
                  <MenuItem value="edit" :class="menuItem">
                    <PencilIcon aria-hidden="true" class="size-3.5" />{{ t('jars.edit') }}
                  </MenuItem>
                  <MenuSeparator class="my-1 h-px bg-line" />
                  <MenuItem value="delete" :class="menuItem">
                    <Trash2Icon aria-hidden="true" class="size-3.5" />{{ t('jars.delete') }}
                  </MenuItem>
                </MenuContent>
              </Menu>
            </div>
            <p class="flex flex-wrap items-baseline gap-x-2">
              <MoneyAmount :cents="j.balanceCents" class="text-card-lead" />
              <span v-if="j.targetCents" class="text-muted">{{ t('jars.of') }} <MoneyAmount :cents="j.targetCents" /></span>
            </p>
            <template v-if="j.targetCents">
              <Meter :value="j.balanceCents" :max="j.targetCents" :locale="locale" :aria-label="t('jars.progressLabel', { name: j.name })">
                <MeterTrack class="h-1.5 overflow-hidden rounded-full bg-raise">
                  <MeterIndicator class="h-full rounded-full bg-acc" />
                </MeterTrack>
              </Meter>
              <span class="text-meta text-muted">{{ j.targetOn ? t('jars.progress', { percent: percent(j), date: date(j.targetOn) }) : percent(j) }}</span>
            </template>
            <span v-else class="text-meta text-muted">{{ t('jars.noTarget') }}</span>
            <Button :class="[btn, 'mt-auto justify-center py-1.5 font-medium']" @click="move(j, 'set')">
              <RefreshCwIcon aria-hidden="true" class="size-3.5" />{{ t('jars.set') }}
            </Button>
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
        <p v-if="!recent.length" class="card p-5 text-muted">
          {{ t('accounts.noRecent') }}
        </p>
        <ul v-else class="card overflow-hidden">
          <li v-for="x in recent" :key="x.id" class="flex items-center gap-3 border-t border-line px-4 py-2 first:border-t-0">
            <PersonalMerchantAvatar :text="txnTitle(x)" :hue="x.categoryId ? categoryById.get(x.categoryId)?.color : null" />
            <span class="min-w-0 grow">
              <span class="block truncate font-medium" :title="txnTitle(x)">{{ txnTitle(x) }}</span>
              <span class="block truncate text-meta text-muted">{{ date(x.bookedOn) }}<template v-if="x.description.trim() && x.note"> · {{ x.note }}</template></span>
            </span>
            <PersonalCategoryBadge v-if="showsCategory(x)" class="hidden sm:inline-flex" :category="x.categoryId ? categoryById.get(x.categoryId) ?? null : null" />
            <MoneyAmount :cents="x.amountCents" :tone="x.transfer?.status === 'confirmed' ? 'none' : 'auto'" class="w-24 shrink-0 text-right font-medium" />
          </li>
        </ul>
      </section>
    </div>

    <PersonalAccountDialog v-model:open="accountOpen" :account="account!" @saved="refreshAccounts()" />
    <PersonalJarDialog v-model:open="jarOpen" :account-id="id" :jar="editingJar" @saved="saved" />
    <PersonalJarMoveDialog v-model:open="moveOpen" :jar="moving" :direction="direction" :today="today" @saved="saved" />

    <AlertDialog :controller="confirm.controller">
      <AlertDialogBackdrop class="fixed inset-0 bg-bg/60" />
      <ConfirmContent v-slot="{ state }" class="fixed top-1/4 left-1/2 w-96 -translate-x-1/2 rounded-lg border border-line-strong bg-panel p-4 text-sm text-text shadow-lg">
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
