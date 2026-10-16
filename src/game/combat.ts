import { FEEL, WEAPON } from '../config/game'
import { particleLimit } from '../platform/quality'
import { sfx } from '../platform/audio'
import { useGame } from './store'
import { playerStats } from './upgrades'
import { distance, shuffle } from '../lib/math'
import { world } from './world'
import type { Enemy, Mortal, Particle, Point, ZoneOptions } from '../types'

export const angleBetween = (from: Point, to: Point) => Math.atan2(to.z - from.z, to.x - from.x)

export const game = () => useGame.getState()
export const stats = () => playerStats(game().levels)

export function ready(key: string, dt: number, interval: number) {
  const left = (world.timers[key] ?? 0) - dt
  world.timers[key] = left <= 0 ? interval : left
  return left <= 0
}

let targetList: Mortal[] = []
export const hittable = () => targetList
export const refreshTargets = () => (targetList = [...world.enemies, ...world.crates])

export const isEnemy = (target: Mortal): target is Enemy => 'def' in target

let credited = ''
export const credit = (id: string) => {
  credited = id
}

const MERGE_WINDOW = 0.15
const MAX_NUMBERS = 40
const BIG_HIT = 20
const BIG_HIT_SHARE = 0.25
const HIT_SPARK_BUDGET = 0.7
const HIT_SPARKS = 3
const TAU = Math.PI * 2
const EXPLOSION_COLORS = ['#ffd24d', '#ff9a2d', '#ff4d2d']

export const hasParticleRoom = () => world.particles.length < particleLimit()

export function emitParticle(
  x: number,
  z: number,
  vx: number,
  vz: number,
  life: number,
  size: number,
  color: string,
): Particle {
  const particle: Particle = { x, z, vx, vz, life, maxLife: life, size, radius: size, color }
  world.particles.push(particle)
  return particle
}

function floater(target: Mortal, amount: number) {
  if (!game().showNumbers) {
    return
  }
  const recent = world.numbers.find((n) => n.target === target && n.age < MERGE_WINDOW)
  if (recent) {
    recent.amount += amount
    recent.big = recent.amount >= target.maxHp * BIG_HIT_SHARE || recent.amount >= BIG_HIT
    return
  }
  if (world.numbers.length >= MAX_NUMBERS) {
    return
  }
  world.numbers.push({
    x: target.x + (Math.random() - 0.5) * target.radius,
    z: target.z,
    amount,
    age: 0,
    big: amount >= BIG_HIT,
    target,
  })
}

export function damage(target: Mortal, amount: number, from: Point | null = world.player) {
  if (isEnemy(target)) {
    const dealt = Math.min(amount, Math.max(0, target.hp))
    if (credited) {
      world.damageBy[credited] = (world.damageBy[credited] ?? 0) + dealt
    }
    floater(target, dealt)
  }
  target.hp -= amount
  target.flash = FEEL.flash
  sfx('hit')

  if (isEnemy(target) && world.particles.length < particleLimit() * HIT_SPARK_BUDGET) {
    for (let i = 0; i < HIT_SPARKS; i++) {
      const angle = Math.random() * TAU
      const life = 0.25 + Math.random() * 0.2
      const size = 0.05 + Math.random() * 0.06
      const spark = emitParticle(
        target.x,
        target.z,
        Math.cos(angle) * (1.5 + Math.random() * 2),
        Math.sin(angle) * (1.5 + Math.random() * 2),
        life,
        size,
        i === 0 ? '#ffffff' : '#ffe27a',
      )
      spark.lift = target.radius * (0.4 + Math.random() * 0.6)
      spark.rise = 1 + Math.random() * 2
    }
  }

  if (!from || !isEnemy(target) || target.def.boss || target.def.behavior) {
    return
  }
  const dist = Math.hypot(target.x - from.x, target.z - from.z) || 1
  const shove = FEEL.knockback / (target.radius * 2)
  target.x += ((target.x - from.x) / dist) * shove
  target.z += ((target.z - from.z) / dist) * shove
}

export function hurtEnemies(targets: Mortal[], amount: number, from?: Point | null) {
  targets.forEach((target) => damage(target, amount, from))
}

export function burst(x: number, z: number, color: string, count: number) {
  for (let i = 0; i < count && hasParticleRoom(); i++) {
    const angle = Math.random() * TAU
    const speed = FEEL.particleSpeed * (0.3 + Math.random() * 0.7)
    const life = FEEL.particleLife * (0.5 + Math.random() * 0.5)
    const size = 0.08 + Math.random() * 0.1
    emitParticle(x, z, Math.cos(angle) * speed, Math.sin(angle) * speed, life, size, color)
  }
}

export function explode(x: number, z: number, radius: number) {
  for (let i = 0; i < 60 && hasParticleRoom(); i++) {
    const angle = Math.random() * TAU
    const speed = (3 + Math.random() * 7) * (radius / 2)
    const life = 0.35 + Math.random() * 0.5
    const size = 0.1 + Math.random() * 0.16
    const color = EXPLOSION_COLORS[i % EXPLOSION_COLORS.length]
    emitParticle(x, z, Math.cos(angle) * speed, Math.sin(angle) * speed, life, size, color)
  }
  for (let i = 0; i < 6 && hasParticleRoom(); i++) {
    const angle = Math.random() * TAU
    const speed = 0.5 + Math.random() * 2
    const life = 0.8 + Math.random() * 0.5
    const size = 0.22 + Math.random() * 0.2
    emitParticle(
      x + Math.cos(angle) * radius * 0.4,
      z + Math.sin(angle) * radius * 0.4,
      Math.cos(angle) * speed,
      Math.sin(angle) * speed - 1,
      life,
      size,
      '#6a5248',
    )
  }
}

export function addZone(x: number, z: number, options: ZoneOptions) {
  const {
    radius,
    damage,
    life,
    color,
    delay = 0,
    tick = Infinity,
    angle,
    slow,
    minor,
    stun,
  } = options
  world.zones.push({
    x,
    z,
    radius,
    damage,
    life,
    color,
    timer: delay,
    tick,
    age: 0,
    span: life,
    wait: delay,
    angle,
    slow,
    minor,
    stun,
    weapon: credited,
  })
}

export const cast = (kind: string, angle: number) => {
  world.player.cast = { kind, angle, age: 0 }
}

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
