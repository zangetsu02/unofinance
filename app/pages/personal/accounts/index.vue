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
</script>

<template>
  <div>
    <AppHeader :page="t('personalNav.accounts')">
      <button id="accounts-new" type="button" class="btn-primary ml-auto" @click="openDialog(null)">
        <PlusIcon aria-hidden="true" class="size-3.5" />{{ t('accounts.new') }}
        <kbd class="rounded border border-current/35 px-1 text-micro leading-none opacity-80">{{ createKey }}</kbd>
      </button>
    </AppHeader>

    <div class="p-5">
      <EmptyState v-if="!accounts.length" class="card" :icon="LandmarkIcon" :title="t('accounts.empty')">
        <Button class="btn" @click="openDialog(null)">
          {{ t('accounts.new') }}
        </Button>
      </EmptyState>
      <!-- A list, not a table: five columns did not fit a phone, and available is the figure that matters. -->
      <ul v-else class="overflow-hidden card">
        <li
          v-for="(a, i) in accounts"
          :key="a.id"
          :data-highlighted="i === highlighted ? '' : undefined"
          class="flex cursor-default items-center gap-3 border-t border-line px-4 py-3 first:border-t-0 hover:bg-hover data-highlighted:bg-acc-soft"
          @mouseenter="highlighted = i"
          @click="open(a.id)"
        >
          <span aria-hidden="true" class="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-raise text-muted">
            <component :is="icons[a.kind]" class="size-4" />
          </span>
          <span class="min-w-0 grow">
            <NuxtLink :to="`/personal/accounts/${a.id}`" :class="[ring, 'block truncate rounded font-medium']" @click.stop>
              {{ a.name }}
            </NuxtLink>
            <span class="block text-meta text-muted">
              {{ t(`accounts.kinds.${a.kind}`) }} · {{ t('accounts.balance') }} <MoneyAmount :cents="a.balanceCents" tone="debt" /> · {{ t('accounts.allocated') }} <MoneyAmount :cents="a.allocatedCents" />
            </span>
            <span v-if="a.overAllocated" class="mt-1 inline-flex items-center gap-1 rounded border border-warn/40 bg-warn/10 px-1.5 text-micro whitespace-nowrap text-warn">
              <CircleAlertIcon aria-hidden="true" class="size-3" />{{ t('accounts.overAllocated') }}
            </span>
          </span>
          <span class="shrink-0 text-right">
            <MoneyAmount :cents="a.availableCents" tone="debt" class="text-section" />
            <span class="block text-meta text-muted">{{ t('accounts.available') }}</span>
          </span>
          <span class="flex shrink-0 gap-0.5" @click.stop>
            <button type="button" class="icon-btn" :aria-label="t('accounts.editOf', { name: a.name })" :title="t('accounts.edit')" @click="openDialog(a)">
              <PencilIcon aria-hidden="true" class="size-3.5" />
            </button>
            <button :id="`delete-${a.id}`" type="button" class="icon-btn" :aria-label="t('accounts.deleteOf', { name: a.name })" :title="t('accounts.delete')" @click="startDelete(a.id)">
              <Trash2Icon aria-hidden="true" class="size-3.5" />
            </button>
          </span>
        </li>
      </ul>
    </div>

    <PersonalAccountDialog v-model:open="dialogOpen" :account="editing" @saved="refresh()" />

    <AlertDialog v-model:open="deleteOpen">
      <AlertDialogBackdrop class="fixed inset-0 bg-bg/60" />
      <AlertDialogContent :final-focus="afterDelete" class="dialog top-1/4 flex w-96 flex-col gap-3 shadow-lg">
        <div class="flex flex-col gap-1">
          <AlertDialogTitle class="text-section">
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
          <AlertDialogClose class="btn">
            {{ t('common.cancel') }}
          </AlertDialogClose>
          <AlertDialogClose value="confirm" class="btn-primary" @action="confirmDelete">
            {{ t('accounts.delete') }}
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>
