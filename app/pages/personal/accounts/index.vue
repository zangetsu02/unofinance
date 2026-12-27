<script setup lang="ts">
import { BanknoteIcon, CircleAlertIcon, CreditCardIcon, LandmarkIcon, PencilIcon, PiggyBankIcon, PlusIcon, Trash2Icon } from '@lucide/vue'
import { keyParts, shortcutKey } from '#shared/shortcuts'
import type { Account, AccountKind } from '#shared/personal-types'

useLastContext().value = '/personal'
const { t } = useI18n()
useHead({ title: () => `${t('personalNav.accounts')} · ${t('common.personalFinance')} · UnoFinance` })
const { data: accounts, refresh } = await useFetch<Account[]>('/api/accounts', { key: 'accounts', default: () => [] })
const nameOf = (id: string) => accounts.value.find(a => a.id === id)?.name ?? ''

const icons: Record<AccountKind, typeof LandmarkIcon> = { checking: LandmarkIcon, card: CreditCardIcon, cash: BanknoteIcon, deposit: PiggyBankIcon }
const open = (id: string) => navigateTo(`/personal/accounts/${id}`)

const editing = ref<Account | null>(null)
const dialogOpen = ref(false)
function openDialog(account: Account | null) {
  editing.value = account
  dialogOpen.value = true
}
const edit = (id: string) => openDialog(accounts.value.find(a => a.id === id) ?? null)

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
    await $fetch(`/api/accounts/${deleteId.value}`, { method: 'DELETE' })
  } catch (e) {
    deleteError.value = t('accounts.deleteFailed')
    throw e
  }
  await refresh()
}
// The row's button is gone after a delete: fall back to the new-account button.
const afterDelete = () => document.getElementById(deleteButton) ?? document.getElementById('accounts-new')

const createKey = keyParts(shortcutKey('create')).join(' ')
const { highlighted } = useListShortcuts({ onCreate: () => openDialog(null), items: accounts, onOpen: open, onEdit: edit })

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const btn = `${ring} rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover`
const iconBtn = `${ring} grid size-7 place-items-center rounded-md text-muted hover:bg-hover hover:text-text`
const th = 'px-3.5 py-1.5 font-medium'
</script>

<template>
  <div>
    <AppHeader :context="t('common.personalFinance')" :page="t('personalNav.accounts')">
      <button id="accounts-new" type="button" :class="[ring, 'ml-auto flex items-center gap-2 rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-bg']" @click="openDialog(null)">
        <PlusIcon aria-hidden="true" class="size-3.5" />{{ t('accounts.new') }}
        <kbd class="rounded border border-current/35 px-1 text-[11px] leading-none opacity-80">{{ createKey }}</kbd>
      </button>
    </AppHeader>

    <div class="max-w-[1180px] p-5">
      <div v-if="!accounts.length" class="flex flex-col items-start gap-3 rounded-lg border border-line bg-panel p-5 text-muted">
        <p>{{ t('accounts.empty') }}</p>
        <Button :class="[btn, 'text-text']" @click="openDialog(null)">
          {{ t('accounts.new') }}
        </Button>
      </div>
      <div v-else class="overflow-hidden rounded-lg border border-line bg-panel">
        <table class="w-full border-collapse">
          <thead>
            <tr class="text-left text-[11.5px] text-faint">
              <th :class="th">
                {{ t('common.name') }}
              </th>
              <th :class="th">
                {{ t('accounts.kind') }}
              </th>
              <th :class="[th, 'text-right']">
                {{ t('accounts.balance') }}
              </th>
              <th :class="[th, 'text-right']">
                {{ t('accounts.allocated') }}
              </th>
              <th :class="[th, 'text-right']">
                {{ t('accounts.available') }}
              </th>
              <th :class="[th, 'w-0']">
                <span class="sr-only">{{ t('accounts.actions') }}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(a, i) in accounts"
              :key="a.id"
              :data-highlighted="i === highlighted ? '' : undefined"
              class="cursor-default border-t border-line hover:bg-hover data-highlighted:bg-acc-soft data-highlighted:shadow-[inset_2px_0_0_var(--acc)]"
              @mouseenter="highlighted = i"
              @click="open(a.id)"
            >
              <td class="px-3.5 py-2">
                <NuxtLink :to="`/personal/accounts/${a.id}`" :class="[ring, 'rounded font-medium']" @click.stop>
                  {{ a.name }}
                </NuxtLink>
              </td>
              <td class="px-3.5 py-2 text-muted">
                <span class="inline-flex items-center gap-1.5">
                  <component :is="icons[a.kind]" aria-hidden="true" class="size-4" />{{ t(`accounts.kinds.${a.kind}`) }}
                </span>
              </td>
              <td class="px-3.5 py-2 text-right">
                <MoneyAmount :cents="a.balanceCents" tone="auto" />
              </td>
              <td class="px-3.5 py-2 text-right">
                <MoneyAmount :cents="a.allocatedCents" />
              </td>
              <td class="px-3.5 py-2 text-right">
                <span class="inline-flex items-center gap-2">
                  <span v-if="a.overAllocated" class="inline-flex items-center gap-1 rounded border border-warn/40 bg-warn/10 px-1.5 text-[11px] whitespace-nowrap text-warn">
                    <CircleAlertIcon aria-hidden="true" class="size-3" />{{ t('accounts.overAllocated') }}
                  </span>
                  <MoneyAmount :cents="a.availableCents" />
                </span>
              </td>
              <td class="px-2 py-1" @click.stop>
                <div class="flex gap-0.5">
                  <button type="button" :class="iconBtn" :aria-label="t('accounts.editOf', { name: a.name })" :title="t('accounts.edit')" @click="openDialog(a)">
                    <PencilIcon aria-hidden="true" class="size-3.5" />
                  </button>
                  <button :id="`delete-${a.id}`" type="button" :class="iconBtn" :aria-label="t('accounts.deleteOf', { name: a.name })" :title="t('accounts.delete')" @click="startDelete(a.id)">
                    <Trash2Icon aria-hidden="true" class="size-3.5" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <PersonalAccountDialog v-model:open="dialogOpen" :account="editing" @saved="refresh()" />

    <AlertDialog v-model:open="deleteOpen">
      <AlertDialogBackdrop class="fixed inset-0 bg-bg/60" />
      <AlertDialogContent :final-focus="afterDelete" class="fixed top-1/4 left-1/2 flex w-96 -translate-x-1/2 flex-col gap-3 rounded-lg border border-line-strong bg-panel p-4 text-[13px] text-text shadow-lg">
        <div class="flex flex-col gap-1">
          <AlertDialogTitle class="font-semibold">
            {{ t('accounts.deleteTitle', { name: deleteId ? nameOf(deleteId) : '' }) }}
          </AlertDialogTitle>
          <AlertDialogDescription class="text-muted">
            {{ t('accounts.deleteText') }}
          </AlertDialogDescription>
        </div>
        <p v-if="deleteError" role="alert" class="flex items-center gap-1.5 text-warn">
          <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ deleteError }}
        </p>
        <div class="flex justify-end gap-2">
          <AlertDialogClose :class="btn">
            {{ t('common.cancel') }}
          </AlertDialogClose>
          <AlertDialogClose value="confirm" :class="[ring, 'rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-panel data-pending:opacity-60']" @action="confirmDelete">
            {{ t('accounts.delete') }}
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>
