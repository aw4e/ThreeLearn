import { describe, expect, it } from 'vitest'
import { ENEMIES } from '../data/enemies'
import { seedRandom } from '../lib/rng'
import { useGame } from './store'
import { startRun, step } from './systems'
import { world } from './world'

function place(id: string, dx: number, dz: number) {
  const def = ENEMIES[id]
  world.enemies.push({
    x: world.player.x + dx,
    z: world.player.z + dz,
    radius: def.radius,
    hp: 1e9,
    maxHp: 1e9,
    flash: 0,
    def,
    vx: 0,
    vz: 0,
    timer: 0,
    dash: false,
  })
}

function reset() {
  seedRandom(5)
  useGame.setState({ muted: true })
  startRun()
  world.enemies.length = 0
}

describe('enemy attacks', () => {
  it('every attacker has data that makes sense', () => {
    for (const def of Object.values(ENEMIES)) {
      for (const attack of def.attacks ?? []) {
        expect(attack.every).toBeGreaterThan(0)
        expect(attack.range).toBeGreaterThan(0)
        expect(attack.damage).toBeGreaterThan(0)
      }
    }
    expect(ENEMIES['boss-dragon'].attacks!.map((a) => a.kind)).toEqual(
      expect.arrayContaining(['fan', 'rain', 'ring', 'slam']),
    )
  })

  it('a cultist shoots when the player is in range and hurts on a hit', () => {
    reset()
    place('cultist', 6, 0)
    const start = useGame.getState().hp
    let fired = false
    for (let t = 0; t < 60 * 12 && !fired; t++) {
      step(1 / 60)
      fired = world.shots.length > 0
    }
    expect(fired).toBe(true)
    for (let t = 0; t < 60 * 3; t++) {
      step(1 / 60)
    }
    expect(useGame.getState().hp).toBeLessThan(start)
  })

  it('a slam is marked first and only then hurts', () => {
    reset()
    place('boss-ogre', 3, 0)
    let marked = false
    for (let t = 0; t < 60 * 10 && !marked; t++) {
      step(1 / 60)
      marked = world.hazards.length > 0
    }
    expect(marked).toBe(true)
    const hazard = world.hazards[0]
    expect(hazard.done).toBe(false)
    expect(hazard.wait).toBeGreaterThan(0.5)
  })

  it('a shooter keeps its distance', () => {
    reset()
    place('wraith', 12, 0)
    for (let t = 0; t < 60 * 8; t++) {
      step(1 / 60)
    }
    const wraith = world.enemies[0]
    expect(Math.hypot(wraith.x - world.player.x, wraith.z - world.player.z)).toBeGreaterThan(5)
  })
})
