import { describe, expect, it } from 'vitest'
import it_ from '../../i18n/locales/it.json'
import en from '../../i18n/locales/en.json'

const leaves = (o: object, p = ''): [string, unknown][] =>
  Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? leaves(v, `${p}${k}.`) : [[`${p}${k}`, v] as [string, unknown]]))

describe('locale files', () => {
  it('have exactly the same keys', () => {
    expect(leaves(en).map(l => l[0]).sort()).toEqual(leaves(it_).map(l => l[0]).sort())
  })
  it('have no empty values', () => {
    for (const [k, v] of [...leaves(it_), ...leaves(en)]) expect(typeof v === 'string' && v.trim() !== '', k).toBe(true)
  })
})
