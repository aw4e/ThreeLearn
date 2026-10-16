import { describe, expect, it } from 'vitest'
import { ENEMIES } from '../data/enemies'
import { UPGRADES } from '../data/upgrades'
import { seedRandom } from '../lib/rng'
import { useGame } from './store'
import { startRun, step } from './systems'
import { maxHpOf, slotInfo } from './upgrades'
import { world } from './world'

function setup(hero: string, levels: Record<string, number>, enemies: [string, number, number][]) {
  seedRandom(3)
  useGame.setState({ muted: true })
  useGame.getState().setClass(hero)
  startRun()
  useGame.setState({ levels, hp: 1e9, offer: null })
  world.enemies.length = 0
  for (const [id, dx, dz] of enemies) {
    const def = ENEMIES[id]
    world.enemies.push({
      x: dx,
      z: dz,
      radius: def.radius,
      hp: 1e9,
      maxHp: 1e9,
      flash: 0,
      def: { ...def, speed: 0 },
      vx: 0,
      vz: 0,
      timer: 0,
      dash: false,
    })
  }
}

describe('weapon identity', () => {
  it('a thrown sword flies out and comes back to the hero', () => {
    setup('knight', { swordthrow: 1 }, [['grunt', 6, 0]])
    let farthest = 0
    let returned = false
    for (let t = 0; t < 60 * 4; t++) {
      step(1 / 60)
      useGame.setState({ status: 'playing', offer: null, hp: 1e9 })
      for (const b of world.bullets) {
        if (b.kind !== 'swordthrow') {
          continue
        }
        farthest = Math.max(farthest, Math.hypot(b.x - world.player.x, b.z - world.player.z))
        if (b.back) {
          returned = true
        }
      }
    }
    expect(farthest).toBeGreaterThan(5)
    expect(returned).toBe(true)
  })

  it('a bash leaves an enemy standing dazed', () => {
    setup('knight', { bash: 1 }, [['grunt', 1.5, 0]])
    let dazed = false
    for (let t = 0; t < 60 * 4 && !dazed; t++) {
      step(1 / 60)
      useGame.setState({ status: 'playing', offer: null, hp: 1e9 })
      dazed = (world.enemies[0].pause ?? 0) > 0
    }
    expect(dazed).toBe(true)
  })

  it('poison settles on the thickest crowd', () => {
    setup('archer', { poison: 1 }, [
      ['grunt', 9, 9],
      ['grunt', -6, 0],
      ['grunt', -6.5, 0.5],
      ['grunt', -7, -0.5],
    ])
    for (let t = 0; t < 60 && world.zones.length === 0; t++) {
      step(1 / 60)
    }
    expect(world.zones[0].x).toBeLessThan(-4)
  })

  it('every skill has a hover card with numbers and what comes next', () => {
    const info = slotInfo(UPGRADES.pulse, 3, { pulse: 3 })
    expect(info.level).toBe('Lv 3/9')
    expect(info.lines.join(' ')).toContain('Damage')
    expect(info.next).toBeTruthy()
    expect(slotInfo(UPGRADES.pulse, 4, { pulse: 4 }).perks).toHaveLength(1)
  })

  it('every hero starts a run at no more than its own maximum health', () => {
    for (const hero of ['knight', 'wizard', 'archer']) {
      setup(hero, {}, [])
      useGame.getState().start(1)
      const { hp, levels } = useGame.getState()
      expect(hp).toBeLessThanOrEqual(maxHpOf(levels))
    }
  })
})
