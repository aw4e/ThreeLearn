import { beforeEach, describe, expect, it } from 'vitest'
import { CLASSES } from '../data/classes'
import { UPGRADES } from '../data/upgrades'
import { seedRandom } from '../lib/rng'
import { owned, playerStats, rollCards, setHero, weaponStats } from './upgrades'
import type { WeaponDef } from '../types'

const weapons = Object.entries(UPGRADES).filter(
  (entry): entry is [string, WeaponDef] => entry[1].kind === 'weapon',
)

describe('weapon data', () => {
  it('pairs every weapon with an item that exists', () => {
    for (const [, def] of weapons) {
      expect(UPGRADES[def.evolve]?.kind).toBe('item')
    }
  })

  it('only lets heroes use weapons that exist, and starts them with one of their own', () => {
    for (const hero of Object.values(CLASSES)) {
      expect(hero.weapons).toContain(hero.start)
      for (const id of hero.weapons) {
        expect(UPGRADES[id]?.kind).toBe('weapon')
      }
    }
  })

  it('gives every weapon to exactly one hero', () => {
    const all = Object.values(CLASSES).flatMap((hero) => hero.weapons)
    expect(new Set(all).size).toBe(all.length)
    expect(all.sort()).toEqual(weapons.map(([id]) => id).sort())
  })

  it('never lowers a stat when a weapon levels up', () => {
    for (const [, def] of weapons) {
      for (let level = 2; level <= def.upgrades.length + 2; level++) {
        const before = weaponStats(def, level - 1)
        const after = weaponStats(def, level)
        expect(after.damage).toBeGreaterThanOrEqual(before.damage)
        expect(after.cooldown).toBeLessThanOrEqual(before.cooldown + 1e-9)
      }
    }
  })
})

describe('awakening', () => {
  const slash = UPGRADES.slash as WeaponDef
  const last = slash.upgrades.length + 1

  beforeEach(() => seedRandom(1))

  it('is only offered when the paired item is held', () => {
    setHero('knight')
    const ids = (levels: Record<string, number>) =>
      rollCards(levels, 40, 'knight').map((c) => `${c.id}:${c.level}`)
    expect(ids({ slash: last })).not.toContain(`slash:${last + 1}`)
    expect(ids({ slash: last, [slash.evolve]: 1 })).toContain(`slash:${last + 1}`)
  })

  it('makes the weapon stronger', () => {
    expect(weaponStats(slash, last + 1).damage).toBeGreaterThan(
      weaponStats(slash, last).damage * 1.5,
    )
  })
})

describe('offers', () => {
  beforeEach(() => seedRandom(7))

  it('only offers a hero its own weapons', () => {
    for (const [id, hero] of Object.entries(CLASSES)) {
      for (const card of rollCards({ [hero.start]: 1 }, 40, id)) {
        if (card.kind === 'weapon') {
          expect(hero.weapons).toContain(card.id)
        }
      }
    }
  })

  it('stops offering a maxed item', () => {
    const maxed = Object.fromEntries(
      Object.entries(UPGRADES)
        .filter(([, d]) => d.kind === 'item')
        .map(([id]) => [id, 5]),
    )
    expect(rollCards({ ...maxed, slash: 1 }, 40, 'knight').some((c) => c.kind === 'item')).toBe(
      false,
    )
  })

  it('keeps the owned weapons list in step with the levels', () => {
    expect(owned({ slash: 3, might: 2 }, 'weapon').map((w) => w.id)).toEqual(['slash'])
  })
})

describe('hero traits', () => {
  it('apply on top of items', () => {
    setHero('knight')
    expect(playerStats({}).maxHp).toBeCloseTo(1.3)
    expect(playerStats({ heart: 2 }).maxHp).toBeCloseTo(1.3 + 0.4)
    setHero('wizard')
    expect(playerStats({}).maxHp).toBeCloseTo(0.85)
    setHero('knight')
  })
})
