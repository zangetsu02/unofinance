<script setup lang="ts">
import { PlusIcon } from '@lucide/vue'
import { formatDate, type AppLocale } from '#shared/format'
import { keyParts, shortcutKey } from '#shared/shortcuts'
import type { Client, Project, ProjectSummary } from '#shared/types'

const route = useRoute()
const { t, locale } = useI18n()
const id = computed(() => route.params.projectId as string)
const { data: project, error } = await useFetch<Project>(() => `/api/projects/${id.value}`)
if (error.value || !project.value) {
  const statusCode = error.value?.statusCode ?? 404
  throw createError({ statusCode, ...(statusCode === 404 && { statusMessage: t('error.projectNotFound') }), fatal: true })
}
useHead({ title: () => `${t('nav.clients')} · ${project.value?.name} · UnoFinance` })

// null = the server's current year, which the summary reports as `today`.
const year = ref<number | null>(null)
const { data: clients, refresh: refreshClients } = await useFetch<Client[]>(() => `/api/projects/${id.value}/clients`, { default: () => [] })
const { data: summary, refresh: refreshSummary } = await useFetch<ProjectSummary>(() => `/api/projects/${id.value}/summary`, { query: computed(() => ({ year: year.value ?? undefined })) })
const today = computed(() => summary.value?.today ?? '')
const thisYear = computed(() => Number(today.value.slice(0, 4)))
const years = computed(() => [thisYear.value - 1, thisYear.value, thisYear.value + 1])
const totals = computed(() => new Map(summary.value?.year.clients.map(c => [c.clientId, c.totalCents])))
const ended = (c: Client) => c.feeEndOn !== null && c.feeEndOn < today.value
const date = (iso: string) => formatDate(iso, locale.value as AppLocale)

const dialogOpen = ref(false)
const editing = ref<Client | null>(null)
function openDialog(client: Client | null) {
  editing.value = client
  dialogOpen.value = true
}
const edit = (clientId: string) => openDialog(clients.value.find(c => c.id === clientId) ?? null)
const { highlighted } = useListShortcuts({ onCreate: () => openDialog(null), items: clients, onOpen: edit, onEdit: edit })
const saved = () => Promise.all([refreshClients(), refreshSummary()])

const none = '—'
const createKey = keyParts(shortcutKey('create'))[0]
const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const cell = 'border-b border-line px-3 py-2'
</script>

<template>
  <div>
    <AppHeader :context="project!.name" :page="t('nav.clients')">
      <SegmentedControl :value="String(year ?? thisYear)" :aria-label="t('clients.year')" class="relative ml-auto flex rounded-md border border-line p-0.5" @value-change="(v: string | null) => v && (year = Number(v) === thisYear ? null : Number(v))">
        <SegmentedControlIndicator class="absolute top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) rounded bg-hover transition-[left,width]" />
        <SegmentedControlItem v-for="y in years" :key="y" :value="String(y)" :class="[ring, 'relative num rounded px-2 py-0.5 text-muted data-checked:text-text']">
          {{ y }}
        </SegmentedControlItem>
      </SegmentedControl>
      <Button :class="[ring, 'flex items-center gap-2 rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-bg']" @click="openDialog(null)">
        <PlusIcon aria-hidden="true" class="size-3.5" />{{ t('clients.new') }}
        <kbd class="rounded border border-current/35 px-1 text-[11px] leading-none opacity-80">{{ createKey }}</kbd>
      </Button>
    </AppHeader>

    <div class="p-5">
      <div v-if="!clients.length" class="flex flex-col items-start gap-3 rounded-lg border border-line bg-panel p-5 text-muted">
        <p>{{ t('clients.empty') }}</p>
        <Button :class="[ring, 'rounded-md border border-line-strong px-2.5 py-1 font-semibold text-text hover:bg-hover']" @click="openDialog(null)">
          {{ t('clients.new') }}
        </Button>
      </div>
      <table v-else class="w-full border-separate border-spacing-0 rounded-lg border border-line bg-panel">
        <thead class="text-left text-[11px] font-semibold text-faint">
          <tr>
            <th :class="cell">
              {{ t('common.name') }}
            </th>
            <th :class="cell">
              {{ t('clients.offer') }}
            </th>
            <th :class="[cell, 'num']">
              {{ t('clients.oneOff') }}
            </th>
            <th :class="[cell, 'num']">
              {{ t('clients.fee') }}
            </th>
            <th :class="cell">
              {{ t('clients.period') }}
            </th>
            <th :class="[cell, 'num']">
              {{ summary?.year.year }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(c, i) in clients"
            :key="c.id"
            :data-highlighted="i === highlighted || undefined"
            :class="['cursor-pointer hover:bg-hover data-highlighted:bg-hover data-highlighted:shadow-[inset_2px_0_0_var(--acc)]', ended(c) && 'text-faint']"
            @click="highlighted = i; edit(c.id)"
          >
            <td :class="cell">
              <button type="button" :class="[ring, 'rounded text-left']" @click.stop="highlighted = i; edit(c.id)">
                {{ c.name }}
              </button>
              <span v-if="ended(c)" class="ml-2 rounded border border-line-strong px-1.5 text-[11px]">{{ t('clients.ended') }}</span>
            </td>
            <td :class="[cell, 'max-w-64 truncate text-muted']" :title="c.offer">
              {{ c.offer }}
            </td>
            <td :class="[cell, 'num']">
              <MoneyAmount v-if="c.oneOffCents !== null" :cents="c.oneOffCents" /><span v-else aria-hidden="true">{{ none }}</span>
            </td>
            <td :class="[cell, 'num']">
              <MoneyAmount v-if="c.feeCents !== null" :cents="c.feeCents" /><span v-else aria-hidden="true">{{ none }}</span>
            </td>
            <td :class="[cell, 'whitespace-nowrap text-muted']">
              <template v-if="c.feeStartOn">
                {{ t('clients.periodRange', { start: date(c.feeStartOn), end: c.feeEndOn ? date(c.feeEndOn) : t('clients.active') }) }}
              </template>
              <span v-else aria-hidden="true">{{ none }}</span>
            </td>
            <td :class="[cell, 'num']">
              <MoneyAmount :cents="totals.get(c.id) ?? 0" />
            </td>
          </tr>
        </tbody>
        <tfoot class="font-semibold">
          <tr>
            <td colspan="5" class="px-3 py-2">
              {{ t('clients.total') }}
            </td>
            <td class="num px-3 py-2">
              <MoneyAmount :cents="summary?.year.revenueCents ?? 0" />
            </td>
          </tr>
        </tfoot>
      </table>
    </div>

    <ProjectsClientDialog v-model:open="dialogOpen" :project-id="id" :client="editing" :today="today" @saved="saved" />
  </div>
</template>
