import { describe, expect, it } from 'vitest'
import { safeRedirect } from '../../shared/safe-redirect'

describe('safeRedirect', () => {
  it.each(['/p/abc', '/personal?x=1', '/'])('keeps %s', p => expect(safeRedirect(p)).toBe(p))
  it.each(['//evil.com', '/\\evil.com', '/\t/evil.com', '/\n/evil.com', '/ x', 'https://x', 'p/abc', '', undefined, ['/p/a'], 42])(
    'rejects %j', p => expect(safeRedirect(p)).toBe('/'))
})
