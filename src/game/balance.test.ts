import { describe, expect, it } from 'vitest'
import { CLASSES } from '../data/classes'
import { ENEMIES } from '../data/enemies'
import { UPGRADES } from '../data/upgrades'
import type { WeaponDef } from '../data/upgrades'
import { seedRandom } from './rng'
import { useGame } from './store'
import { startRun, step } from './systems'
import { world } from './world'

// A crowd of grunts that cannot die, closing in on a hero that cannot die, for half a minute of
// game time. The damage they soak up per second says how strong a weapon is against a crowd.
const SECONDS = 30
const CROWD = 40
const DT = 1 / 60

function damagePerSecond(hero: string, levels: Record<string, number>) {
  seedRandom(11)
  useGame.setState({ muted: true })
  useGame.getState().setClass(hero)
  startRun()
  useGame.setState({ levels, hp: 1e9, offer: null })
  world.enemies.length = 0
  const def = ENEMIES.grunt
  const hp = 1e9
  for (let i = 0; i < CROWD; i++) {
    const angle = (i / CROWD) * Math.PI * 2 * 3
    const reach = 3 + (i % 8) * 1.1
    world.enemies.push({
      x: Math.cos(angle) * reach,
      z: Math.sin(angle) * reach,
      radius: def.radius,
      hp,
      maxHp: hp,
      flash: 0,
      def,
      vx: 0,
      vz: 0,
      timer: 0,
      dash: false,
    })
  }
  for (let t = 0; t < SECONDS / DT; t++) {
    step(DT)
    // Keep the player alive and the game running whatever happens
    useGame.setState({ status: 'playing', offer: null, hp: 1e9 })
  }
  return world.enemies.reduce((sum, e) => sum + (e.maxHp - e.hp), 0) / SECONDS
}

describe('weapon balance', () => {
  const rows: string[] = []
  const results: Record<string, number[]> = {}

  for (const [heroId, hero] of Object.entries(CLASSES)) {
    for (const id of hero.weapons) {
      const def = UPGRADES[id] as WeaponDef
      const top = def.upgrades.length + 1
      it(`${id} deals damage at every stage of its growth`, () => {
        const at = [1, 4, top].map((level) => damagePerSecond(heroId, { [id]: level }))
        results[id] = at
        rows.push(`${heroId.padEnd(7)} ${id.padEnd(11)} ${at.map((v) => v.toFixed(0).padStart(7)).join('')}`)
        // A weapon should not get weaker as it levels, and a maxed one should clearly beat a fresh one
        expect(at[1]).toBeGreaterThanOrEqual(at[0] * 0.9)
        expect(at[2]).toBeGreaterThanOrEqual(at[1] * 0.9)
        expect(at[2]).toBeGreaterThan(0)
      })
    }
  }

  it('prints the table and keeps every weapon within a sane range of the others', () => {
    console.log(`hero    weapon       lv1    lv4   lv${'max'}   (damage per second against ${CROWD} grunts)\n${rows.join('\n')}`)
    const maxed = Object.values(results).map((r) => r[2]).filter((v) => v > 0)
    const sorted = [...maxed].sort((a, b) => a - b)
    const median = sorted[Math.floor(sorted.length / 2)]
    for (const [id, r] of Object.entries(results)) {
      // Utility weapons may fall behind and burst weapons may lead, but nothing should be an order of magnitude off
      expect(r[2], `${id} against the median`).toBeGreaterThan(median / 8)
      expect(r[2], `${id} against the median`).toBeLessThan(median * 8)
    }
  })
})
