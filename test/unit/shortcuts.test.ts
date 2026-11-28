import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSequenceMatcher, keyParts } from '../../shared/shortcuts'

const ev = (key: string, extra: object = {}) => ({ key, ctrlKey: false, metaKey: false, target: null, ...extra })

// The unit project runs in node: targets are plain objects shaped like elements.
const el = (tagName: string, extra: object = {}) => ({ tagName, ...extra }) as unknown as EventTarget

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('createSequenceMatcher', () => {
  it('runs a two-key sequence within the timeout, once', () => {
    const fn = vi.fn()
    const m = createSequenceMatcher({ 'g d': fn })
    m(ev('g'))
    vi.advanceTimersByTime(300)
    expect(m(ev('d'))).toBe(true)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('drops the sequence after the timeout', () => {
    const fn = vi.fn()
    const m = createSequenceMatcher({ 'g d': fn })
    m(ev('g'))
    vi.advanceTimersByTime(900)
    expect(m(ev('d'))).toBe(false)
    expect(fn).not.toHaveBeenCalled()
  })

  it('ignores plain keys typed in fields', () => {
    const fn = vi.fn()
    const m = createSequenceMatcher({ d: fn })
    for (const tag of ['input', 'textarea', 'select']) expect(m(ev('d', { target: el(tag.toUpperCase()) }))).toBe(false)
    expect(m(ev('d', { target: el('DIV', { isContentEditable: true }) }))).toBe(false)
    expect(fn).not.toHaveBeenCalled()
  })

  it('maps ctrl or meta plus k to mod+k, even inside a field', () => {
    const fn = vi.fn()
    const m = createSequenceMatcher({ 'mod+k': fn })
    expect(m(ev('k', { ctrlKey: true }))).toBe(true)
    expect(m(ev('k', { metaKey: true, target: el('INPUT') }))).toBe(true)
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('handles single keys such as ?', () => {
    const fn = vi.fn()
    expect(createSequenceMatcher({ '?': fn })(ev('?'))).toBe(true)
    expect(fn).toHaveBeenCalledTimes(1)
  })
})

describe('keyParts', () => {
  it('formats for the platform', () => {
    expect(keyParts('mod+k')).toEqual(['Ctrl', 'K'])
    expect(keyParts('mod+k', true)).toEqual(['⌘', 'K'])
    expect(keyParts('g d')).toEqual(['G', 'D'])
  })
})
