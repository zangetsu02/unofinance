import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import MoneyAmount from '~/components/MoneyAmount.vue'
import MoneyInput from '~/components/MoneyInput.vue'

const plain = (s: string | null | undefined) => s?.replace(/[\u00a0\u202f]/g, ' ')

async function mountInput(modelValue: number | null = null) {
  const w = await mountSuspended(MoneyInput, { props: { modelValue, 'label': 'Importo', 'onUpdate:modelValue': (v: number | null) => w.setProps({ modelValue: v }) }, attachTo: document.body })
  return w
}
async function type(w: Awaited<ReturnType<typeof mountInput>>, value: string) {
  const input = w.get('input')
  ;(input.element as HTMLInputElement).value = value
  await input.trigger('input')
  await flushPromises()
}

afterEach(async () => {
  await useNuxtApp().$i18n.setLocale('it')
  document.body.innerHTML = ''
})

describe('MoneyInput', () => {
  it('emits cents while typing and shows the formatted amount on blur', async () => {
    const w = await mountInput()
    await type(w, '1.234,56')
    expect(w.emitted('update:modelValue')!.at(-1)).toEqual([123456])
    await w.get('input').trigger('blur')
    expect(plain((w.get('input').element as HTMLInputElement).value)).toBe('1.234,56 €')
    expect(w.get('input').attributes('aria-invalid')).toBeUndefined()
    w.unmount()
  })

  it('formats in English too', async () => {
    await useNuxtApp().$i18n.setLocale('en')
    const w = await mountInput()
    await type(w, '1,234.56')
    expect(w.emitted('update:modelValue')!.at(-1)).toEqual([123456])
    await w.get('input').trigger('blur')
    expect(plain((w.get('input').element as HTMLInputElement).value)).toBe('€1,234.56')
    w.unmount()
  })

  it('marks invalid text and emits null, keeping what was typed', async () => {
    const w = await mountInput(500)
    expect(plain((w.get('input').element as HTMLInputElement).value)).toBe('5,00 €')
    await type(w, '12abc')
    expect(w.emitted('update:modelValue')!.at(-1)).toEqual([null])
    expect(w.get('input').attributes('aria-invalid')).toBe('true')
    expect(w.text()).toContain('Importo non valido')
    await w.get('input').trigger('blur')
    expect((w.get('input').element as HTMLInputElement).value).toBe('12abc')
    await type(w, '')
    expect(w.get('input').attributes('aria-invalid')).toBeUndefined()
    w.unmount()
  })

  it('takes a value set from outside', async () => {
    const w = await mountInput(null)
    await w.setProps({ modelValue: 2400 })
    expect(plain((w.get('input').element as HTMLInputElement).value)).toBe('24,00 €')
    w.unmount()
  })
})

describe('MoneyAmount', () => {
  it('mutes the cents and colours by sign only with tone auto', async () => {
    const w = await mountSuspended(MoneyAmount, { props: { cents: -123456, tone: 'auto' } })
    expect(plain(w.text())).toBe('-1.234,56 €')
    expect(plain(w.get('.text-muted').text())).toBe(',56')
    expect(w.classes()).toContain('text-neg')
    await w.setProps({ cents: 5, tone: 'none' })
    expect(w.classes()).not.toContain('text-pos')
    await w.setProps({ tone: 'auto' })
    expect(w.classes()).toContain('text-pos')
  })
})
