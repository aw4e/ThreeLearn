import { ENEMIES } from '../data/enemies'
import type { EnemyDef } from '../data/enemies'
import { STAGES } from '../data/stages'
import type { Pattern, Wave } from '../data/stages'
import type { Behavior, WeaponStats } from '../data/upgrades'
import {
  AGGRO,
  CHARGE,
  CHEST,
  CONTACT,
  COLORS,
  CRATE,
  ENEMY,
  FEEL,
  FORMATION,
  GEM,
  PLAYER,
  SHIELD,
  TRANSITION,
  WEAPON,
} from './config'
import { sfx } from './audio'
import { readAxis } from './input'
import { meteorPose } from './meteor'
import { newSeed, random, seedRandom } from './rng'
import { obstacles } from './terrain'
import { useGame } from './store'
import { maxHpOf, maxShieldOf, owned, playerStats, weaponStats } from './upgrades'
import { distance, moveToward, nearest, shuffle, touching } from './utils'
import type { Body } from './utils'
import { resetWorld, world } from './world'
import type { Bullet, Enemy, Gem, Mortal } from './world'

interface Point {
  x: number
  z: number
}

type WeaponBehavior = (id: string, stats: WeaponStats, dt: number) => void

interface ZoneOptions {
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
}

const game = () => useGame.getState()
const stats = () => playerStats(game().levels)

// True once per interval, keyed so every weapon and wave keeps its own clock
function ready(key: string, dt: number, interval: number) {
  const left = (world.timers[key] ?? 0) - dt
  world.timers[key] = left <= 0 ? interval : left
  return left <= 0
}

// Enemies and crates both take weapon damage
// Rebuilt once per step, so no weapon has to allocate a list of its own
let targetList: Mortal[] = []
const hittable = () => targetList
const refreshTargets = () => (targetList = [...world.enemies, ...world.crates])

const isEnemy = (target: Mortal): target is Enemy => 'def' in target

// Every weapon hit goes through here: damage, white flash and a small shove
// The shove points away from where the hit came from, nothing moves when from is null
function damage(target: Mortal, amount: number, from: Point | null = world.player) {
  target.hp -= amount
  target.flash = FEEL.flash
  sfx('hit')

  if (!from || !isEnemy(target) || target.def.boss || target.def.behavior) return
  const dist = Math.hypot(target.x - from.x, target.z - from.z) || 1
  const shove = FEEL.knockback / (target.radius * 2)
  target.x += ((target.x - from.x) / dist) * shove
  target.z += ((target.z - from.z) / dist) * shove
}

function hurtEnemies(targets: Mortal[], amount: number, from?: Point | null) {
  targets.forEach((target) => damage(target, amount, from))
}

function burst(x: number, z: number, color: string, count: number) {
  for (let i = 0; i < count && world.particles.length < FEEL.maxParticles; i++) {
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
function explode(x: number, z: number, radius: number) {
  const colors = ['#ffd24d', '#ff9a2d', '#ff4d2d']
  for (let i = 0; i < 60 && world.particles.length < FEEL.maxParticles; i++) {
    const angle = Math.random() * Math.PI * 2
    const speed = (3 + Math.random() * 7) * (radius / 2)
    const life = 0.35 + Math.random() * 0.5
    const size = 0.1 + Math.random() * 0.16
    world.particles.push({
      x, z, vx: Math.cos(angle) * speed, vz: Math.sin(angle) * speed,
      life, maxLife: life, size, radius: size, color: colors[i % colors.length],
    })
  }
  for (let i = 0; i < 6 && world.particles.length < FEEL.maxParticles; i++) {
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

function updateParticles(dt: number) {
  for (const p of world.particles) {
    p.x += p.vx * dt
    p.z += p.vz * dt
    p.life -= dt
    p.radius = p.size * Math.max(0, p.life / p.maxLife)
  }
  world.particles = world.particles.filter((p) => p.life > 0)
}

// Flash timers run out here, and the flash wins over the normal color
function paint(dt: number) {
  const calm = game().reduceEffects
  for (const enemy of world.enemies) {
    enemy.flash = Math.max(0, enemy.flash - dt)
    const flashing = enemy.flash > 0 && !calm
    enemy.color = flashing ? FEEL.flashColor : enemy.dash ? CHARGE.flash : enemy.def.color
  }
  for (const crate of world.crates) {
    crate.flash = Math.max(0, crate.flash - dt)
    crate.color = crate.flash > 0 && !calm ? FEEL.flashColor : undefined
  }
}

function movePlayer(dt: number) {
  const axis = readAxis()
  const speed = PLAYER.speed * stats().speed
  world.player.x += axis.x * speed * dt
  world.player.z += axis.z * speed * dt
  if (axis.x || axis.z) world.player.angle = Math.atan2(axis.z, axis.x)
}

function regenerate(dt: number) {
  const { hp, shield, levels } = game()
  if (hp < maxHpOf(levels)) game().heal(PLAYER.regen * stats().regen * dt)

  world.sinceHit += dt
  const maxShield = maxShieldOf(levels)
  if (shield < maxShield && world.sinceHit > SHIELD.delay) {
    game().rechargeShield(maxShield * SHIELD.rate * dt)
  }
}

const onCircle = (angle: number, reach: number) => ({
  x: world.player.x + Math.cos(angle) * reach,
  z: world.player.z + Math.sin(angle) * reach,
})

function spawnEnemy(def: EnemyDef, at: Point, heading = { x: 0, z: 0 }) {
  if (world.enemies.length >= ENEMY.maxCount && !def.boss) return

  if (def.boss) sfx('boss')

  const growth = 1 + world.time * ENEMY.hpGrowth
  const hp = def.hp * STAGES[game().stage].hpScale * growth
  world.enemies.push({
    x: at.x,
    z: at.z,
    vx: heading.x,
    vz: heading.z,
    timer: CHARGE.walk,
    dash: false,
    radius: def.radius,
    color: def.color,
    hp,
    maxHp: hp,
    flash: 0,
    def,
  })
}

const randomAngle = () => random() * Math.PI * 2

const FORMATIONS: Record<Pattern, (def: EnemyDef, count: number) => void> = {
  scatter: (def) => spawnEnemy(def, onCircle(randomAngle(), ENEMY.spawnDistance)),

  swarm: (def, count) => {
    const center = onCircle(randomAngle(), ENEMY.spawnDistance)
    for (let i = 0; i < count; i++) {
      const angle = randomAngle()
      const reach = Math.sqrt(random()) * FORMATION.swarmRadius
      spawnEnemy(def, {
        x: center.x + Math.cos(angle) * reach,
        z: center.z + Math.sin(angle) * reach,
      })
    }
  },

  ring: (def, count) => {
    const start = randomAngle()
    for (let i = 0; i < count; i++) {
      const angle = start + (i / count) * Math.PI * 2
      spawnEnemy(def, onCircle(angle, ENEMY.spawnDistance))
    }
  },

  // A row that sweeps across the field on a random side, crossing near the player
  line: (def, count) => {
    const heading = (Math.floor(random() * 4) * Math.PI) / 2
    const dir = { x: Math.cos(heading), z: Math.sin(heading) }
    const side = { x: -dir.z, z: dir.x }
    const shift = (random() * 2 - 1) * FORMATION.lineOffset
    const back = ENEMY.spawnDistance * 1.2

    for (let i = 0; i < count; i++) {
      const across = (i - (count - 1) / 2) * FORMATION.spacing + shift
      spawnEnemy(
        def,
        {
          x: world.player.x - dir.x * back + side.x * across,
          z: world.player.z - dir.z * back + side.z * across,
        },
        { x: dir.x * def.speed, z: dir.z * def.speed },
      )
    }
  },
}

function spawnWaves(dt: number) {
  const index = game().stage
  const elapsed = world.time - world.stageStart
  STAGES[index].waves.forEach((wave: Wave, i) => {
    const rate = world.enraged && !ENEMIES[wave.enemy].boss ? AGGRO.spawn : 1
    if (elapsed < wave.from || !ready(`wave${index}-${i}`, dt * rate, wave.interval)) return
    FORMATIONS[wave.pattern ?? 'scatter'](ENEMIES[wave.enemy], wave.count ?? 1)
  })
}

function spawnCrates(dt: number) {
  const { player } = world
  world.crates = world.crates.filter(
    (crate) => distance(crate, player) < CRATE.despawnDistance,
  )
  if (!ready('crate', dt, CRATE.interval) || world.crates.length >= CRATE.max) return

  const angle = random() * Math.PI * 2
  const reach = CRATE.minDistance + random() * (CRATE.maxDistance - CRATE.minDistance)
  const hp = CRATE.hp * (1 + world.time * ENEMY.hpGrowth)
  world.crates.push({
    x: player.x + Math.cos(angle) * reach,
    z: player.z + Math.sin(angle) * reach,
    radius: CRATE.radius,
    hp,
    maxHp: hp,
    flash: 0,
  })
}

function pushApart(a: Body, b: Body) {
  const dist = distance(a, b) || 1
  const overlap = a.radius + b.radius - dist
  if (overlap <= 0) return

  const shiftX = ((b.x - a.x) / dist) * (overlap / 2)
  const shiftZ = ((b.z - a.z) / dist) * (overlap / 2)
  a.x -= shiftX
  a.z -= shiftZ
  b.x += shiftX
  b.z += shiftZ
}

// Walks, then dashes in the direction it locked on to when the walk ended
function moveCharger(enemy: Enemy, dt: number) {
  enemy.timer -= dt
  if (enemy.dash) {
    enemy.x += enemy.vx * dt
    enemy.z += enemy.vz * dt
    if (enemy.timer <= 0) {
      enemy.dash = false
      enemy.timer = CHARGE.walk
    }
    return
  }

  moveToward(enemy, world.player, enemy.def.speed, dt)
  if (enemy.timer > 0) return

  const aim = Math.atan2(world.player.z - enemy.z, world.player.x - enemy.x)
  const speed = enemy.def.speed * CHARGE.boost
  enemy.vx = Math.cos(aim) * speed
  enemy.vz = Math.sin(aim) * speed
  enemy.dash = true
  enemy.timer = CHARGE.dash
}

function moveEnemy(enemy: Enemy, dt: number) {
  switch (enemy.def.behavior) {
    case 'march':
      enemy.x += enemy.vx * dt
      enemy.z += enemy.vz * dt
      break
    case 'charge':
      moveCharger(enemy, dt)
      break
    default:
      moveToward(enemy, world.player, enemy.def.speed, dt)
  }
}

const marching = (enemy: Enemy) => enemy.def.behavior === 'march'

const GRID_CELL = 4
const cellKey = (cx: number, cz: number) => (cx & 0xffff) * 65536 + (cz & 0xffff)

// Only enemies in the same or a neighbouring cell can overlap, so each one checks a
// handful of others instead of the whole crowd. The cell is wider than the biggest
// pair of radii, which keeps every possible overlap inside the 3 by 3 block.
function separate(crowd: Enemy[]) {
  const grid = new Map<number, number[]>()
  crowd.forEach((enemy, i) => {
    const key = cellKey(Math.floor(enemy.x / GRID_CELL), Math.floor(enemy.z / GRID_CELL))
    const cell = grid.get(key)
    if (cell) cell.push(i)
    else grid.set(key, [i])
  })

  crowd.forEach((a, i) => {
    const cx = Math.floor(a.x / GRID_CELL)
    const cz = Math.floor(a.z / GRID_CELL)
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        grid.get(cellKey(cx + dx, cz + dz))?.forEach((j) => {
          if (j > i) pushApart(a, crowd[j])
        })
      }
    }
  })
}

function moveEnemies(dt: number) {
  const { enemies, player } = world
  // Enemies run on a faster clock while a boss is around, the boss itself does not
  const rush = world.enraged ? AGGRO.speed : 1
  enemies.forEach((enemy) => {
    const { x, z } = enemy
    const slowed = (enemy.slow ?? 0) > 0
    if (slowed) enemy.slow = Math.max(0, enemy.slow! - dt)
    moveEnemy(enemy, (enemy.def.boss ? dt : dt * rush) * (slowed ? 0.4 : 1))
    // Sprites face where the enemy is going, and keep the last heading when it stands still
    if (enemy.x !== x || enemy.z !== z) enemy.angle = Math.atan2(enemy.z - z, enemy.x - x)
  })

  // Marchers that flew past are gone without a drop; the rest keep their formation
  world.enemies = enemies.filter(
    (enemy) => !marching(enemy) || distance(enemy, player) < FORMATION.despawn,
  )

  separate(world.enemies.filter((enemy) => !marching(enemy)))
}

// Delay waits before the first hit, tick repeats it, and no tick means a single hit
function addZone(x: number, z: number, options: ZoneOptions) {
  const { radius, damage, life, color, delay = 0, tick = Infinity, angle, slow, minor } = options
  world.zones.push({ x, z, radius, damage, life, color, timer: delay, tick, age: 0, span: life, wait: delay, angle, slow, minor })
}

const cast = (kind: string, angle: number) => {
  world.player.cast = { kind, angle, age: 0 }
}

// Runs something a moment from now, in game time so it waits while the game is paused
function later(delay: number, run: () => void) {
  world.later.push({ at: world.time + delay, run })
}

const inRange = (bodies: Mortal[]) =>
  bodies.filter((body) => distance(body, world.player) < WEAPON.range)

function randomTargets(count: number) {
  return shuffle(inRange(hittable())).slice(0, count)
}

const projectile: WeaponBehavior = (id, weapon, dt) => {
  if (!ready(id, dt, weapon.cooldown)) return

  const { player } = world
  const target = nearest(hittable(), player, WEAPON.range)
  if (!target) return
  sfx('shoot')

  const aim = Math.atan2(target.z - player.z, target.x - player.x)
  cast(id, aim)
  for (let i = 0; i < weapon.count; i++) {
    const angle = aim + (i - (weapon.count - 1) / 2) * WEAPON.spread
    world.bullets.push({
      x: player.x + Math.cos(angle) * 0.5,
      z: player.z + Math.sin(angle) * 0.5,
      radius: weapon.size,
      kind: id,
      angle,
      vx: Math.cos(angle) * weapon.speed,
      vz: Math.sin(angle) * weapon.speed,
      life: WEAPON.bulletLife,
      damage: weapon.damage,
      pierce: weapon.pierce,
      bounce: weapon.bounce,
      homing: weapon.homing,
      splash: weapon.splash * stats().area,
      hit: new Set(),
    })
  }
}

const orbit: WeaponBehavior = (id, weapon, dt) => {
  const ring = (count: number, reach: number, turn: number) =>
    Array.from({ length: count }, (_, i) => {
      const angle = turn * world.time * weapon.speed + (i * Math.PI * 2) / count
      return {
        x: world.player.x + Math.cos(angle) * reach,
        z: world.player.z + Math.sin(angle) * reach,
        radius: weapon.size,
        angle: turn > 0 ? angle : angle + Math.PI,
      }
    })
  const reach = WEAPON.orbitRadius * stats().area
  // An outer ring turns the other way
  const blades = [...ring(weapon.count, reach, 1), ...ring(weapon.echo, reach * 1.7, -1)]
  world.blades.push(...blades)

  if (!ready(id, dt, weapon.cooldown)) return
  const hit = hittable().filter((target) =>
    blades.some((blade) => touching(blade, target)),
  )
  hurtEnemies(hit, weapon.damage)
}

// What color a weapon's zones have, which decides how they are drawn
const ZONE_COLORS: Record<string, string> = {
  wave: COLORS.pulse,
  pool: COLORS.pool,
  meteor: COLORS.strike,
  poison: COLORS.poison,
  rain: COLORS.rain,
  slash: COLORS.slash,
  bash: COLORS.bash,
  banner: COLORS.banner,
  frost: COLORS.frost,
  trap: COLORS.trap,
}

// One swing: a zone in front of the hero, one behind it with a second count, and slash waves
function swing(id: string, weapon: WeaponStats, aim: number) {
  const { player } = world
  const reach = weapon.size * (id === 'bash' ? 0.6 : 0.55)
  for (let i = 0; i < weapon.count; i++) {
    const angle = aim + i * Math.PI
    addZone(player.x + Math.cos(angle) * reach, player.z + Math.sin(angle) * reach, {
      radius: weapon.size,
      damage: weapon.damage,
      life: 0.35,
      color: ZONE_COLORS[id],
      angle,
      slow: weapon.slow || undefined,
    })
  }
  for (let i = 0; i < weapon.wave; i++) {
    const angle = aim + (i - (weapon.wave - 1) / 2) * 0.5
    world.bullets.push({
      x: player.x + Math.cos(angle) * 1.2,
      z: player.z + Math.sin(angle) * 1.2,
      radius: 0.7,
      kind: 'wavecut',
      angle,
      vx: Math.cos(angle) * 12,
      vz: Math.sin(angle) * 12,
      life: 0.6,
      damage: weapon.damage * 0.7,
      pierce: 99,
      bounce: 0,
      homing: 0,
      splash: 0,
      hit: new Set(),
    })
  }
}

// A sweep of the sword in front of the hero
const melee: WeaponBehavior = (id, weapon, dt) => {
  if (!ready(id, dt, weapon.cooldown)) return

  const { player } = world
  const target = nearest(hittable(), player, weapon.size + 2)
  if (!target) return
  const aim = Math.atan2(target.z - player.z, target.x - player.x)
  cast(id, aim)
  sfx(id === 'bash' ? 'bash' : 'shoot')
  swing(id, weapon, aim)
  for (let k = 1; k <= weapon.echo; k++) {
    later(0.22 * k, () => {
      sfx(id === 'bash' ? 'bash' : 'shoot')
      swing(id, weapon, aim)
    })
  }
}

// Lightning from the hero to the nearest enemy, then on to whoever is closest to that one
function zap(weapon: WeaponStats, first: Mortal) {
  const hit = new Set<Mortal>()
  const points = [{ x: world.player.x, z: world.player.z }]
  let from: Point = world.player
  let target: Mortal | undefined = first
  let amount = weapon.damage
  for (let i = 0; i < weapon.count && target; i++) {
    hit.add(target)
    damage(target, amount, from)
    points.push({ x: target.x, z: target.z })
    amount *= 0.85
    from = target
    target = nearest(hittable().filter((t) => !hit.has(t)), target, weapon.size)
  }
  world.beams.push({ points, life: 0.28, maxLife: 0.28 })
  sfx('zap')
}

const chain: WeaponBehavior = (id, weapon, dt) => {
  if (!ready(id, dt, weapon.cooldown)) return

  const { player } = world
  const first = nearest(hittable(), player, weapon.size + 2)
  if (!first) return
  cast(id, Math.atan2(first.z - player.z, first.x - player.x))
  zap(weapon, first)
  for (let k = 1; k <= weapon.echo; k++) {
    later(0.3 * k, () => {
      const next = nearest(hittable(), world.player, weapon.size + 2)
      if (next) zap(weapon, next)
    })
  }
}

// A banner at the hero's feet, or spikes strewn behind it
const plant: WeaponBehavior = (id, weapon, dt) => {
  if (!ready(id, dt, weapon.cooldown)) return

  const { player } = world
  cast(id, player.angle ?? 0)
  sfx('plant')
  for (let i = 0; i < weapon.count; i++) {
    let x = player.x
    let z = player.z
    if (id === 'trap') {
      const angle = (player.angle ?? 0) + Math.PI + (random() - 0.5) * 1.8
      const far = 1.2 + random() * 1.6
      x += Math.cos(angle) * far
      z += Math.sin(angle) * far
    } else if (i > 0) {
      const angle = random() * Math.PI * 2
      x += Math.cos(angle) * 3.5
      z += Math.sin(angle) * 3.5
    }
    addZone(x, z, {
      radius: weapon.size,
      damage: weapon.damage,
      life: weapon.duration,
      tick: id === 'trap' ? 0.4 : WEAPON.zoneTick,
      color: ZONE_COLORS[id],
      slow: weapon.slow || undefined,
    })
  }
}

const aura: WeaponBehavior = (id, weapon, dt) => {
  if (!ready(id, dt, weapon.cooldown)) return

  cast(id, world.player.angle ?? 0)
  const ring = (grow: number) => {
    if (id === 'frost') sfx('frost')
    addZone(world.player.x, world.player.z, {
      radius: weapon.size * grow,
      damage: weapon.damage,
      life: WEAPON.pulseLife,
      color: ZONE_COLORS[id],
      slow: weapon.slow || undefined,
    })
  }
  ring(1)
  for (let k = 1; k <= weapon.echo; k++) later(0.35 * k, () => ring(1 + 0.2 * k))
}

const pool: WeaponBehavior = (id, weapon, dt) => {
  if (!ready(id, dt, weapon.cooldown)) return

  const targets = randomTargets(weapon.count)
  if (targets.length) cast(id, Math.atan2(targets[0].z - world.player.z, targets[0].x - world.player.x))
  targets.forEach(({ x, z }) => {
    const options = {
      radius: weapon.size,
      damage: weapon.damage,
      life: weapon.duration,
      tick: WEAPON.zoneTick,
      color: ZONE_COLORS[id],
      slow: weapon.slow || undefined,
    }
    addZone(x, z, options)
    // Small fires start up around the main one
    for (let k = 0; k < weapon.cluster; k++) {
      const angle = random() * Math.PI * 2
      const far = weapon.size * (1 + random())
      addZone(x + Math.cos(angle) * far, z + Math.sin(angle) * far, {
        ...options,
        radius: weapon.size * 0.55,
        damage: weapon.damage * 0.7,
        minor: true,
      })
    }
  })
}

const strike: WeaponBehavior = (id, weapon, dt) => {
  if (!ready(id, dt, weapon.cooldown)) return

  const targets = randomTargets(weapon.count)
  if (targets.length) {
    cast(id, Math.atan2(targets[0].z - world.player.z, targets[0].x - world.player.x))
    sfx('whistle')
  }
  targets.forEach(({ x, z }) => {
    const options = {
      radius: weapon.size,
      damage: weapon.damage,
      life: WEAPON.strikeDelay + WEAPON.strikeAfter,
      delay: WEAPON.strikeDelay,
      color: ZONE_COLORS[id],
    }
    addZone(x, z, options)
    // Fragments land around it a little later
    for (let k = 0; k < weapon.cluster; k++) {
      const angle = random() * Math.PI * 2
      const far = weapon.size * (0.9 + random() * 1.2)
      addZone(x + Math.cos(angle) * far, z + Math.sin(angle) * far, {
        ...options,
        radius: weapon.size * 0.5,
        damage: weapon.damage * 0.5,
        delay: WEAPON.strikeDelay + 0.12 * (k + 1),
        life: WEAPON.strikeDelay + 0.12 * (k + 1) + WEAPON.strikeAfter,
        minor: true,
      })
    }
  })
}

const BEHAVIORS: Record<Behavior, WeaponBehavior> = {
  projectile,
  orbit,
  aura,
  pool,
  strike,
  melee,
  chain,
  plant,
}

function runWeapons(dt: number) {
  world.blades = []
  const bonus = stats()

  for (const { id, def, level } of owned(game().levels, 'weapon')) {
    const base = weaponStats(def, level)
    BEHAVIORS[def.behavior](
      id,
      {
        ...base,
        damage: base.damage * bonus.damage,
        cooldown: base.cooldown * bonus.cooldown,
        size: base.size * bonus.area,
      },
      dt,
    )
  }
}

function updateEffects(dt: number) {
  for (const bullet of world.bullets) {
    if (bullet.homing > 0) steer(bullet, dt)
    bullet.x += bullet.vx * dt
    bullet.z += bullet.vz * dt
    bullet.life -= dt
  }

  for (const zone of world.zones) {
    zone.life -= dt
    zone.age += dt
    // The falling rock sheds embers
    if (zone.color === COLORS.strike && zone.age < zone.wait && world.particles.length < FEEL.maxParticles) {
      const { lift, dx } = meteorPose(zone.age, zone.wait)
      const life = 0.35
      world.particles.push({
        x: zone.x + dx + (Math.random() - 0.5) * 0.4,
        z: zone.z - lift * 0.75 + (Math.random() - 0.5) * 0.4,
        vx: 1.5, vz: 1.5, life, maxLife: life, size: 0.22, radius: 0.22,
        color: Math.random() < 0.5 ? '#ffb02d' : '#ff5a2d',
      })
    }
    zone.timer -= dt
    if (zone.timer > 0) continue

    // A strike lands with a thump, its fragments only with a puff
    if (zone.color === COLORS.strike && zone.minor) burst(zone.x, zone.z, '#ffb02d', 6)
    else if (zone.color === COLORS.strike) {
      world.shake = Math.max(world.shake, FEEL.crateShake * 1.6)
      explode(zone.x, zone.z, zone.radius)
      sfx('boom')
    }
    // Arrows land with a small burst
    if (zone.color === COLORS.rain) {
      burst(zone.x, zone.z, '#ffd24d', 8)
      sfx('hit')
    }
    zone.timer = zone.tick
    const caught = hittable().filter((target) => touching(zone, target))
    hurtEnemies(
      caught,
      zone.damage,
      // Lingering pools hold enemies in place, only one-off blasts push them
      zone.tick === Infinity ? zone : null,
    )
    if (zone.slow) {
      for (const target of caught) if (isEnemy(target)) target.slow = Math.max(target.slow ?? 0, zone.slow)
    }
  }
  world.zones = world.zones.filter((zone) => zone.life > 0)

  for (const beam of world.beams) beam.life -= dt
  world.beams = world.beams.filter((beam) => beam.life > 0)
}

// Bolts that find their way: the heading turns a little towards the closest enemy it has not hit
function steer(bullet: Bullet, dt: number) {
  const target = nearest(hittable().filter((t) => !bullet.hit.has(t)), bullet, 9)
  if (!target) return
  const heading = Math.atan2(bullet.vz, bullet.vx)
  const want = Math.atan2(target.z - bullet.z, target.x - bullet.x)
  const gap = ((((want - heading + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI
  const turn = Math.max(-1, Math.min(1, gap)) * Math.min(Math.abs(gap), 5 * bullet.homing * dt)
  const speed = Math.hypot(bullet.vx, bullet.vz)
  bullet.angle = heading + turn
  bullet.vx = Math.cos(bullet.angle) * speed
  bullet.vz = Math.sin(bullet.angle) * speed
}

// Gems grow and change color with the xp they carry
// The look comes from the enemy's base xp, the value grows with stage and time just
// like enemy health does, so leveling keeps pace with tougher enemies
function dropGem(x: number, z: number, baseXp: number) {
  const tier = GEM.tiers.find((t) => baseXp >= t.value)
  const growth = 1 + world.time * ENEMY.hpGrowth
  world.gems.push({
    x,
    z,
    radius: GEM.radius * (tier?.scale ?? 1),
    color: tier?.color,
    value: baseXp * STAGES[game().stage].hpScale * growth,
  })
}

// Gems left far behind fuse into one per grid cell, so the list stays short in long
// runs and no xp is lost
function mergeFarGems(dt: number) {
  if (world.gems.length < GEM.mergeAbove || !ready('mergeGems', dt, 2)) return

  const cells = new Map<string, Gem>()
  const kept: Gem[] = []
  for (const gem of world.gems) {
    if (distance(gem, world.player) < GEM.mergeDistance) {
      kept.push(gem)
      continue
    }
    const key = `${Math.round(gem.x / GEM.cell)},${Math.round(gem.z / GEM.cell)}`
    const merged = cells.get(key)
    if (merged) {
      merged.value += gem.value
      merged.radius = Math.min(merged.radius * 1.1, GEM.radius * 3)
    } else {
      cells.set(key, gem)
    }
  }
  world.gems = [...kept, ...cells.values()]
}

// Beating a boss moves the run on to the next stage, if there is one
function advanceStage() {
  if (game().stage + 1 >= STAGES.length) return
  world.stageStart = world.time
  world.transition = { from: game().stage, x: world.player.x, z: world.player.z, age: 0 }
  game().nextStage()
  sfx('stage')
}

function onEnemyDeath({ x, z, def }: Enemy) {
  burst(x, z, def.color, def.boss ? 40 : def.chest ? 14 : 6)
  if (def.boss) world.shake = FEEL.bossShake
  sfx(def.boss ? 'bossDeath' : 'kill')
  dropGem(x, z, def.xp)
  if (def.chest) world.chests.push({ x, z, radius: CHEST.radius })
  if (def.boss) advanceStage()
  world.kills++
}

function onCrateBreak(crates: Mortal[]) {
  crates.forEach(({ x, z }) => burst(x, z, COLORS.crate, 14))
  world.shake = Math.max(world.shake, FEEL.crateShake)
  sfx('crate')
  game().openCrate()
}

function resolveHits() {
  const targets = hittable()
  for (const bullet of world.bullets) {
    const target = targets.find((t) => !bullet.hit.has(t) && touching(bullet, t))
    if (!target) continue

    damage(target, bullet.damage, bullet)
    bullet.hit.add(target)
    if (bullet.splash > 0) {
      hurtEnemies(
        targets.filter((t) => t !== target && distance(t, bullet) < bullet.splash),
        bullet.damage * 0.6,
        bullet,
      )
      burst(bullet.x, bullet.z, COLORS.shard, 8)
    }

    // A bouncing shot turns to the nearest enemy it has not hit yet instead of ending
    const next =
      bullet.bounce > 0
        ? nearest(targets.filter((t) => t !== target && !bullet.hit.has(t)), bullet, 9)
        : undefined
    if (next) {
      bullet.bounce--
      const speed = Math.hypot(bullet.vx, bullet.vz)
      sfx('ricochet')
      bullet.angle = Math.atan2(next.z - bullet.z, next.x - bullet.x)
      bullet.vx = Math.cos(bullet.angle) * speed
      bullet.vz = Math.sin(bullet.angle) * speed
      bullet.life = Math.max(bullet.life, 0.8)
    } else if (bullet.pierce-- <= 0) bullet.life = 0
  }

  world.enemies.filter((enemy) => enemy.hp <= 0).forEach(onEnemyDeath)
  world.enemies = world.enemies.filter((enemy) => enemy.hp > 0)
  const broken = world.crates.filter((crate) => crate.hp <= 0)
  if (broken.length) onCrateBreak(broken)
  world.crates = world.crates.filter((crate) => crate.hp > 0)
  world.bullets = world.bullets.filter((bullet) => bullet.life > 0)
}

function collectGems(dt: number) {
  const { gems, player } = world
  const range = PLAYER.pickupRange * stats().magnet
  gems
    .filter((gem) => distance(gem, player) < range)
    .forEach((gem) => moveToward(gem, player, GEM.pullSpeed, dt))

  const collected = gems.filter((gem) => touching(gem, player))
  if (!collected.length) return

  const xp = collected.reduce((sum, gem) => sum + gem.value, 0)
  const before = game().level
  game().gainXp(xp * stats().xpGain)
  sfx(game().level > before ? 'levelUp' : 'gem')
  world.gems = gems.filter((gem) => !collected.includes(gem))
}

function openChests() {
  const chest = world.chests.find((c) => touching(c, world.player))
  if (!chest) return

  world.chests = world.chests.filter((c) => c !== chest)
  sfx('chest')
  game().openChest()
}

function damagePlayer(dt: number) {
  const touch = world.enemies
    .filter((enemy) => touching(enemy, world.player))
    .reduce((sum, enemy) => sum + enemy.def.damage, 0)
  if (!touch) return

  const capped = Math.min(touch, maxHpOf(game().levels) * CONTACT.maxShare)
  world.shake = Math.max(world.shake, FEEL.hitShake)
  world.sinceHit = 0
  game().hurt(capped * stats().armor * dt)
  sfx(game().status === 'dead' ? 'death' : 'hurt')
}

function advanceClock(dt: number) {
  world.time += dt
  const seconds = Math.floor(world.time)
  if (seconds !== game().time || world.kills !== game().kills) {
    game().setClock(seconds, world.kills)
  }
}

// Boss health shown as a percent so the HUD only updates when it visibly moves
function syncBoss() {
  const boss = world.enemies.find((enemy) => enemy.def.boss)
  world.enraged = !!boss
  const ratio = boss ? Math.round(Math.max(0, boss.hp / boss.maxHp) * 100) / 100 : null
  if (ratio !== game().boss) game().setBoss(ratio)
}

// Trees, rocks and the like are solid: whoever walks into one slides along its edge
function collide() {
  const solids = obstacles(STAGES[game().stage].props, world.player)
  const pushOut = (body: Body) => {
    for (const solid of solids) {
      const dx = body.x - solid.x
      const dz = body.z - solid.z
      const gap = body.radius * 0.8 + solid.radius
      const d2 = dx * dx + dz * dz
      if (d2 >= gap * gap) continue
      const d = Math.sqrt(d2) || 0.001
      body.x = solid.x + (dx / d) * gap
      body.z = solid.z + (dz / d) * gap
    }
  }
  pushOut(world.player)
  for (const enemy of world.enemies) {
    if (!marching(enemy)) pushOut(enemy)
  }
}

function runLater() {
  const due = world.later.filter((job) => job.at <= world.time)
  if (!due.length) return
  world.later = world.later.filter((job) => job.at > world.time)
  due.forEach((job) => job.run())
}

export function step(dt: number) {
  advanceClock(dt)
  runLater()
  if (world.transition && (world.transition.age += dt) > TRANSITION.duration) world.transition = null
  movePlayer(dt)
  regenerate(dt)
  spawnWaves(dt)
  spawnCrates(dt)
  moveEnemies(dt)
  collide()
  refreshTargets()
  runWeapons(dt)
  updateEffects(dt)
  resolveHits()
  updateParticles(dt)
  paint(dt)
  syncBoss()
  world.shake = Math.max(0, world.shake - dt * FEEL.shakeDecay)
  collectGems(dt)
  mergeFarGems(dt)
  openChests()
  damagePlayer(dt)
}

export function startRun() {
  const seed = newSeed()
  seedRandom(seed)
  resetWorld()
  game().start(seed)
}

export function exitToMenu() {
  resetWorld()
  game().toMenu()
}
