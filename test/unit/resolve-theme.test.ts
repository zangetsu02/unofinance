import { describe, expect, it } from 'vitest'
import { resolveTheme } from '../../shared/theme'

describe('resolveTheme', () => {
  it.each([
    ['dark', true, 'dark'],
    ['light', false, 'light'],
    ['system', true, 'light'],
    ['system', false, 'dark'],
    ['bogus', true, 'light'],
    [undefined, false, 'dark']
  ])('%s with prefersLight=%s gives %s', (choice, prefersLight, expected) => {
    expect(resolveTheme(choice, prefersLight)).toBe(expected)
  })
})
