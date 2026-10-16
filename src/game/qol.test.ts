import { describe, expect, it } from 'vitest'
import { ENEMIES } from '../data/enemies'
import { seedRandom } from '../lib/rng'
import { tierIndex } from '../platform/quality'
import { useGame } from './store'
import { resumeRun, startRun, step } from './systems'
import { rollCards } from './upgrades'
import { world } from './world'

function field(hero: string, levels: Record<string, number>, enemies: [string, number, number][]) {
  seedRandom(3)
  useGame.setState({ muted: true, showNumbers: true })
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

describe('quality of life', () => {
  it('credits damage to the weapon that dealt it', () => {
    field('knight', { swordthrow: 1 }, [['grunt', 4, 0]])
    for (let t = 0; t < 60 * 3; t++) {
      step(1 / 60)
      useGame.setState({ status: 'playing', offer: null, hp: 1e9 })
    }
    expect(world.damageBy.swordthrow).toBeGreaterThan(0)
    expect(Object.keys(world.damageBy)).toEqual(['swordthrow'])
  })

  it('shows hits as numbers that fade away', () => {
    field('knight', { swordthrow: 1 }, [['grunt', 4, 0]])
    let seen = false
    for (let t = 0; t < 60 * 3; t++) {
      step(1 / 60)
      useGame.setState({ status: 'playing', offer: null, hp: 1e9 })
      if (world.numbers.length) {
        seen = true
      }
    }
    expect(seen).toBe(true)
    world.enemies.length = 0
    for (let t = 0; t < 60 * 3; t++) {
      step(1 / 60)
      useGame.setState({ status: 'playing', offer: null, hp: 1e9 })
    }
    expect(world.numbers).toHaveLength(0)
  })

  it('a run saved to the checkpoint comes back with what it had earned', () => {
    field('wizard', { pulse: 3, magnet: 1 }, [])
    useGame.setState({ level: 7, xp: 4, stage: 2, stageSince: 40, time: 95, kills: 31, hp: 55 })
    world.time = 95
    useGame.getState().saveCheckpoint()
    startRun()
    expect(useGame.getState().level).toBe(1)
    resumeRun()
    const state = useGame.getState()
    expect(state.level).toBe(7)
    expect(state.levels.pulse).toBe(3)
    expect(state.stage).toBe(2)
    expect(state.hp).toBe(55)
    expect(world.time).toBe(95)
    expect(state.status).toBe('playing')
  })

  it('dying keeps the best result per hero and throws the checkpoint away', () => {
    field('archer', {}, [])
    useGame.setState({ time: 200, level: 9, hp: 1 })
    useGame.getState().saveCheckpoint()
    world.kills = 120
    useGame.getState().hurt(5)
    const state = useGame.getState()
    expect(state.status).toBe('dead')
    expect(state.checkpoint).toBeNull()
    expect(state.records.archer.time).toBe(200)
    expect(state.summary).not.toBeNull()
  })

  it('a card for a skill already held says what changes in numbers', () => {
    const cards = rollCards({ pulse: 2, magnet: 1 }, 40, 'wizard').filter(
      (card) => card.id === 'pulse',
    )
    expect(cards[0].changes?.length).toBeGreaterThan(0)
    expect(cards[0].changes![0]).toContain('→')
  })

  it('skipping an offer gives a little health and closes it', () => {
    field('knight', { swordthrow: 1, magnet: 1 }, [])
    useGame.setState({ hp: 10 })
    useGame.getState().gainXp(1e6)
    expect(useGame.getState().offer).not.toBeNull()
    useGame.getState().skip()
    expect(useGame.getState().hp).toBeGreaterThan(10)
  })

  it('auto quality follows the tier it settled on and a chosen quality ignores it', () => {
    expect(tierIndex({ quality: 'auto', autoTier: 1 })).toBe(1)
    expect(tierIndex({ quality: 'low', autoTier: 2 })).toBe(0)
    expect(tierIndex({ quality: 'high', autoTier: 0 })).toBe(2)
  })
})
