<script setup lang="ts">
import { Field, FieldLabel } from '@ui-sdk/vue/field'
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/vue/radio'
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@ui-sdk/vue/segmented-control'
import { ACCENTS, type Accent, type ThemeChoice } from '#shared/theme'

const { t, locale, locales, setLocale } = useI18n()
useHead({ title: () => `${t('common.settings')} · UnoFinance` })
const { theme, accent, themeState, accentState, resolvedTheme } = usePreferencesUi()

const themeValues: ThemeChoice[] = ['system', 'dark', 'light']
const accentValues = ACCENTS
const languages = computed(() => locales.value.map(l => ({ value: l.code, label: l.name ?? l.code })))
const seg = segmented
const row = 'flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6'
</script>

<template>
  <div>
    <AppHeader :page="t('common.settings')" />
    <div class="p-5">
      <div class="card max-w-2xl divide-y divide-line">
      <Field :class="row">
        <FieldLabel class="font-medium">{{ t('settings.theme') }}</FieldLabel>
        <SegmentedControl
          :class="seg.root"
          :value="themeState.value"
          @value-change="(v: string | null) => themeValues.includes(v as ThemeChoice) && theme.set(v as ThemeChoice)"
        >
          <SegmentedControlIndicator :class="seg.indicator" />
          <SegmentedControlItem
            v-for="v in themeValues"
            :key="v"
            :value="v"
            :class="seg.item"
          >
            {{ t(`settings.themes.${v}`) }}
          </SegmentedControlItem>
        </SegmentedControl>
      </Field>

      <Field :class="row">
        <FieldLabel class="font-medium">{{ t('settings.accent') }}</FieldLabel>
        <RadioGroup
          class="flex flex-wrap gap-4"
          :value="accentState.value"
          @value-change="(v: string | null) => accentValues.includes(v as Accent) && accent.set(v as Accent)"
        >
          <label v-for="a in accentValues" :key="a" class="flex items-center gap-2">
            <Radio :value="a" class="grid size-4 place-items-center rounded-full border border-line-strong outline-none focus-visible:ring-2 focus-visible:ring-acc">
              <RadioIndicator class="size-2 rounded-full bg-text" />
            </Radio>
            <span :data-theme="resolvedTheme" :data-accent="a" class="size-4 rounded-full bg-acc" data-allow-mismatch="attribute" aria-hidden="true" />
            {{ t(`settings.accents.${a}`) }}
          </label>
        </RadioGroup>
      </Field>

      <Field :class="row">
        <FieldLabel class="font-medium">{{ t('settings.language') }}</FieldLabel>
        <SegmentedControl
          :class="seg.root"
          :value="locale"
          @value-change="(v: string | null) => languages.some(l => l.value === v) && setLocale(v as 'it' | 'en')"
        >
          <SegmentedControlIndicator :class="seg.indicator" />
          <SegmentedControlItem v-for="l in languages" :key="l.value" :value="l.value" :class="seg.item">
            {{ l.label }}
          </SegmentedControlItem>
        </SegmentedControl>
      </Field>
      </div>
    </div>
  </div>
</template>
