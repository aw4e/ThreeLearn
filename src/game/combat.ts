import { FEEL, WEAPON } from './config'
import { particleLimit } from './quality'
import { sfx } from './audio'
import { useGame } from './store'
import { playerStats } from './upgrades'
import { distance, shuffle } from './utils'
import { world } from './world'
import type { Enemy, Mortal } from './world'

// What every weapon and the systems around it share: targets, damage, zones and small effects

export interface Point {
  x: number
  z: number
}

export interface ZoneOptions {
  radius: number
  damage: number
  life: number
  color: string
  delay?: number
  tick?: number
  // The way a zone faces, for ones that are not round
  angle?: number
  slow?: number
  minor?: boolean
  stun?: number
}

export const game = () => useGame.getState()
export const stats = () => playerStats(game().levels)

// True once per interval, keyed so every weapon and wave keeps its own clock
export function ready(key: string, dt: number, interval: number) {
  const left = (world.timers[key] ?? 0) - dt
  world.timers[key] = left <= 0 ? interval : left
  return left <= 0
}

// Enemies and crates both take weapon damage
// Rebuilt once per step, so no weapon has to allocate a list of its own
let targetList: Mortal[] = []
export const hittable = () => targetList
export const refreshTargets = () => (targetList = [...world.enemies, ...world.crates])

export const isEnemy = (target: Mortal): target is Enemy => 'def' in target

// The weapon whose damage is being dealt right now, so the run summary can say which did the work
let credited = ''
export const credit = (id: string) => {
  credited = id
}

const MERGE_WINDOW = 0.15
const MAX_NUMBERS = 40

// A hit shows as a number over the enemy. Hits on one enemy in a short time add up, so a swarm of
// small ticks reads as one figure instead of a blur.
function floater(target: Mortal, amount: number) {
  if (!game().showNumbers) return
  const recent = world.numbers.find((n) => n.target === target && n.age < MERGE_WINDOW)
  if (recent) {
    recent.amount += amount
    recent.big = recent.amount >= target.maxHp * 0.25 || recent.amount >= 20
    return
  }
  if (world.numbers.length >= MAX_NUMBERS) return
  world.numbers.push({
    x: target.x + (Math.random() - 0.5) * target.radius,
    z: target.z,
    amount,
    age: 0,
    big: amount >= 20,
    target,
  })
}

// Every weapon hit goes through here: damage, white flash and a small shove
// The shove points away from where the hit came from, nothing moves when from is null
export function damage(target: Mortal, amount: number, from: Point | null = world.player) {
  if (isEnemy(target)) {
    // Overkill does not count, so a weapon is credited with the health it actually took
    const dealt = Math.min(amount, Math.max(0, target.hp))
    if (credited) world.damageBy[credited] = (world.damageBy[credited] ?? 0) + dealt
    floater(target, dealt)
  }
  target.hp -= amount
  target.flash = FEEL.flash
  sfx('hit')
  // A hit knocks a few sparks off the enemy, thrown up and out
  if (isEnemy(target) && world.particles.length < particleLimit() * 0.7) {
    for (let i = 0; i < 3; i++) {
      const angle = Math.random() * Math.PI * 2
      const life = 0.25 + Math.random() * 0.2
      const size = 0.05 + Math.random() * 0.06
      world.particles.push({
        x: target.x, z: target.z, vx: Math.cos(angle) * (1.5 + Math.random() * 2), vz: Math.sin(angle) * (1.5 + Math.random() * 2),
        life, maxLife: life, size, radius: size, color: i === 0 ? '#ffffff' : '#ffe27a',
        lift: target.radius * (0.4 + Math.random() * 0.6), rise: 1 + Math.random() * 2,
      })
    }
  }

  if (!from || !isEnemy(target) || target.def.boss || target.def.behavior) return
  const dist = Math.hypot(target.x - from.x, target.z - from.z) || 1
  const shove = FEEL.knockback / (target.radius * 2)
  target.x += ((target.x - from.x) / dist) * shove
  target.z += ((target.z - from.z) / dist) * shove
}

export function hurtEnemies(targets: Mortal[], amount: number, from?: Point | null) {
  targets.forEach((target) => damage(target, amount, from))
}

export function burst(x: number, z: number, color: string, count: number) {
  for (let i = 0; i < count && world.particles.length < particleLimit(); i++) {
    const angle = Math.random() * Math.PI * 2
    const speed = FEEL.particleSpeed * (0.3 + Math.random() * 0.7)
    const life = FEEL.particleLife * (0.5 + Math.random() * 0.5)
    const size = 0.08 + Math.random() * 0.1
    world.particles.push({
      x,
      z,
      vx: Math.cos(angle) * speed,
      vz: Math.sin(angle) * speed,
      life,
      maxLife: life,
      size,
      radius: size,
      color,
    })
  }
}

// A fireball: fast embers fly out and slow dark smoke follows
export function explode(x: number, z: number, radius: number) {
  const colors = ['#ffd24d', '#ff9a2d', '#ff4d2d']
  for (let i = 0; i < 60 && world.particles.length < particleLimit(); i++) {
    const angle = Math.random() * Math.PI * 2
    const speed = (3 + Math.random() * 7) * (radius / 2)
    const life = 0.35 + Math.random() * 0.5
    const size = 0.1 + Math.random() * 0.16
    world.particles.push({
      x, z, vx: Math.cos(angle) * speed, vz: Math.sin(angle) * speed,
      life, maxLife: life, size, radius: size, color: colors[i % colors.length],
    })
  }
  for (let i = 0; i < 6 && world.particles.length < particleLimit(); i++) {
    const angle = Math.random() * Math.PI * 2
    const speed = 0.5 + Math.random() * 2
    const life = 0.8 + Math.random() * 0.5
    const size = 0.22 + Math.random() * 0.2
    world.particles.push({
      x: x + Math.cos(angle) * radius * 0.4, z: z + Math.sin(angle) * radius * 0.4,
      vx: Math.cos(angle) * speed, vz: Math.sin(angle) * speed - 1,
      life, maxLife: life, size, radius: size, color: '#6a5248',
    })
  }
}

// Delay waits before the first hit, tick repeats it, and no tick means a single hit
export function addZone(x: number, z: number, options: ZoneOptions) {
  const { radius, damage, life, color, delay = 0, tick = Infinity, angle, slow, minor, stun } = options
  world.zones.push({ x, z, radius, damage, life, color, timer: delay, tick, age: 0, span: life, wait: delay, angle, slow, minor, stun, weapon: credited })
}

export const cast = (kind: string, angle: number) => {
  world.player.cast = { kind, angle, age: 0 }
}

// Runs something a moment from now, in game time so it waits while the game is paused
export function later(delay: number, run: () => void) {
  const by = credited
  world.later.push({
    at: world.time + delay,
    run: () => {
      credit(by)
      run()
    },
  })
}

export const inRange = (bodies: Mortal[]) =>
  bodies.filter((body) => distance(body, world.player) < WEAPON.range)

export function randomTargets(count: number) {
  return shuffle(inRange(hittable())).slice(0, count)
}
