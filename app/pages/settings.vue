<script setup lang="ts">
import { Field, FieldLabel } from '@ui-sdk/vue/field'
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/vue/radio'
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@ui-sdk/vue/segmented-control'
import type { Accent, ThemeChoice } from '#shared/theme'

useHead({ title: 'Impostazioni · UnoFinance' })
const { theme, accent, themeState, accentState, resolvedTheme } = usePreferencesUi()

const themes: { value: ThemeChoice, label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'dark', label: 'Scuro' },
  { value: 'light', label: 'Chiaro' }
]
const accents: { value: Accent, label: string }[] = [
  { value: 'grafite', label: 'Grafite' },
  { value: 'indaco', label: 'Indaco' },
  { value: 'smeraldo', label: 'Smeraldo' },
  { value: 'ambra', label: 'Ambra' }
]
</script>

<template>
  <div>
    <AppHeader context="UnoFinance" page="Impostazioni" />
    <div class="flex max-w-xl flex-col gap-6 p-5">
    <Field>
      <FieldLabel>Tema</FieldLabel>
      <SegmentedControl
        class="relative inline-flex w-fit isolate rounded-md border border-line bg-panel p-0.5"
        :value="themeState.value"
        @value-change="(v: string | null) => themes.some(t => t.value === v) && theme.set(v as ThemeChoice)"
      >
        <SegmentedControlIndicator class="absolute -z-10 rounded bg-hover top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) w-(--segmented-control-indicator-width) h-(--segmented-control-indicator-height)" />
        <SegmentedControlItem
          v-for="t in themes"
          :key="t.value"
          :value="t.value"
          class="rounded border border-transparent px-3 py-1 text-muted outline-none focus-visible:ring-2 focus-visible:ring-acc data-[checked]:border-line-strong data-[checked]:font-semibold data-[checked]:text-text"
        >
          {{ t.label }}
        </SegmentedControlItem>
      </SegmentedControl>
    </Field>

    <Field>
      <FieldLabel>Accento</FieldLabel>
      <RadioGroup
        class="flex flex-wrap gap-4"
        :value="accentState.value"
        @value-change="(v: string | null) => accents.some(a => a.value === v) && accent.set(v as Accent)"
      >
        <label v-for="a in accents" :key="a.value" class="flex items-center gap-2">
          <Radio :value="a.value" class="grid size-4 place-items-center rounded-full border border-line-strong outline-none focus-visible:ring-2 focus-visible:ring-acc">
            <RadioIndicator class="size-2 rounded-full bg-text" />
          </Radio>
          <span :data-theme="resolvedTheme" :data-accent="a.value" class="size-4 rounded-full bg-acc" data-allow-mismatch="attribute" aria-hidden="true" />
          {{ a.label }}
        </label>
      </RadioGroup>
    </Field>
    </div>
  </div>
</template>
