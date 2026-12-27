import { describe, expect, it } from 'vitest'
import { niceCeil } from '../../app/utils/charts'

describe('niceCeil', () => {
  it('rounds up to 1, 2, 2.5 or 5 times a power of ten', () => {
    expect([0, -5, 1, 7, 180, 2300, 84000, 100000].map(niceCeil)).toEqual([0, 0, 1, 10, 200, 2500, 100000, 100000])
  })
})
