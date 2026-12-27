import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSequenceMatcher, keyParts, SHORTCUTS, shortcutKey } from '../../shared/shortcuts'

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

  it('maps ctrl plus k to mod+k, even inside a field', () => {
    const fn = vi.fn()
    const m = createSequenceMatcher({ 'mod+k': fn })
    expect(m(ev('k', { ctrlKey: true }))).toBe(true)
    expect(m(ev('k', { ctrlKey: true, target: el('INPUT') }))).toBe(true)
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('handles single keys such as ?', () => {
    const fn = vi.fn()
    expect(createSequenceMatcher({ '?': fn })(ev('?'))).toBe(true)
    expect(fn).toHaveBeenCalledTimes(1)
  })
})

describe('exact matching', () => {
  it('ignores repeats and IME composition', () => {
    const fn = vi.fn()
    const m = createSequenceMatcher({ '?': fn })
    expect(m(ev('?', { repeat: true }))).toBe(false)
    expect(m(ev('?', { isComposing: true }))).toBe(false)
    expect(fn).not.toHaveBeenCalled()
  })

  it('does not treat Shift+G as g', () => {
    const fn = vi.fn()
    const m = createSequenceMatcher({ 'g d': fn })
    expect(m(ev('G', { shiftKey: true }))).toBe(false)
    m(ev('d'))
    expect(fn).not.toHaveBeenCalled()
    // Caps Lock gives 'G' without shiftKey and still counts as g.
    m(ev('G'))
    expect(m(ev('d'))).toBe(true)
  })

  it('rejects mod+k with extra modifiers', () => {
    const fn = vi.fn()
    const m = createSequenceMatcher({ 'mod+k': fn })
    expect(m(ev('K', { ctrlKey: true, shiftKey: true }))).toBe(false)
    expect(m(ev('k', { ctrlKey: true, altKey: true }))).toBe(false)
    expect(fn).not.toHaveBeenCalled()
  })

  it('clears a pending sequence on a modifier combo', () => {
    const fn = vi.fn()
    const m = createSequenceMatcher({ 'g d': fn })
    m(ev('g'))
    m(ev('x', { altKey: true }))
    expect(m(ev('d'))).toBe(false)
    expect(fn).not.toHaveBeenCalled()
  })

  it('uses Meta on mac and Ctrl elsewhere', () => {
    const mac = vi.fn()
    const linux = vi.fn()
    const onMac = createSequenceMatcher({ 'mod+k': mac }, 800, true)
    const onLinux = createSequenceMatcher({ 'mod+k': linux }, 800, false)
    expect(onMac(ev('k', { ctrlKey: true }))).toBe(false)
    expect(onMac(ev('k', { metaKey: true }))).toBe(true)
    expect(onLinux(ev('k', { metaKey: true }))).toBe(false)
    expect(onLinux(ev('k', { ctrlKey: true }))).toBe(true)
    expect([mac.mock.calls.length, linux.mock.calls.length]).toEqual([1, 1])
  })
})

describe('keyParts', () => {
  it('formats for the platform', () => {
    expect(keyParts('mod+k')).toEqual(['Ctrl', 'K'])
    expect(keyParts('mod+k', true)).toEqual(['⌘', 'K'])
    expect(keyParts('g d')).toEqual(['G', 'D'])
  })
})

describe('project shortcuts', () => {
  it('lists the project and list bindings', () => {
    expect(['clients', 'resources', 'projects', 'create'].map(id => shortcutKey(id as never))).toEqual(['g c', 'g r', 'g p', 'c'])
    expect(SHORTCUTS.filter(s => ['clients', 'resources', 'projects', 'create'].includes(s.id)).every(s => s.scope === 'navigation')).toBe(true)
  })

  it('binds g t to the movements', () => {
    expect(shortcutKey('transactions')).toBe('g t')
    expect(SHORTCUTS.find(s => s.id === 'transactions')?.scope).toBe('navigation')
  })

  it('tells c apart from g c', () => {
    const create = vi.fn()
    const clients = vi.fn()
    const m = createSequenceMatcher({ 'c': create, 'g c': clients })
    expect(m(ev('c'))).toBe(true)
    expect([create.mock.calls.length, clients.mock.calls.length]).toEqual([1, 0])
    m(ev('g'))
    expect(m(ev('c'))).toBe(true)
    expect([create.mock.calls.length, clients.mock.calls.length]).toEqual([1, 1])
    // A late c after g is a plain c.
    m(ev('g'))
    vi.advanceTimersByTime(900)
    m(ev('c'))
    expect([create.mock.calls.length, clients.mock.calls.length]).toEqual([2, 1])
  })
})

describe('Enter', () => {
  it('runs on the page but leaves focused buttons and links alone', () => {
    const fn = vi.fn()
    const m = createSequenceMatcher({ Enter: fn })
    expect(m(ev('Enter', { target: el('BUTTON') }))).toBe(false)
    expect(m(ev('Enter', { target: el('A') }))).toBe(false)
    expect(m(ev('Enter', { target: el('BODY') }))).toBe(true)
    expect(fn).toHaveBeenCalledTimes(1)
  })
})
