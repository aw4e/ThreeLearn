import { describe, expect, it } from 'vitest'
import { runScore } from './score'

describe('runScore', () => {
  it('adds survived seconds, kills and levels with their weights', () => {
    expect(runScore({ time: 61.9, kills: 10, level: 3 })).toBe(61 + 20 + 150)
  })

  it('stays within the uint32 range the contract stores', () => {
    expect(runScore({ time: 7200, kills: 100000, level: 99 })).toBeLessThan(2 ** 32)
  })
})
