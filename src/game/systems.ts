import { ENEMIES, enemyName } from '../data/enemies'
import type { EnemyDef } from '../data/enemies'
import { STAGES } from '../data/stages'
import type { Pattern, Wave } from '../data/stages'
import {
  AGGRO,
  CHARGE,
  NUMBER_LIFE,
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
} from './config'
import { sfx } from './audio'
import {
  burst,
  credit,
  explode,
  game,
  hittable,
  hurtEnemies,
  isEnemy,
  ready,
  refreshTargets,
  stats,
  damage,
} from './combat'
import type { Point } from './combat'
import { flash, updateEnemyAttacks } from './enemyfire'
import { particleLimit } from './quality'
import { runWeapons } from './weapons'
import { readAxis } from './input'
import { meteorPose } from './meteor'
import { newSeed, random, seedRandom } from './rng'
import { obstacles } from './terrain'
import { maxHpOf, maxShieldOf } from './upgrades'
import { distance, moveToward, nearest, touching } from './utils'
import type { Body } from './utils'
import { resetWorld, world } from './world'
import type { Bullet, Enemy, Gem, Mortal } from './world'

function updateParticles(dt: number) {
  for (const corpse of world.corpses) {
    corpse.age += dt
    // It is white for a moment, like any enemy that is hit
    corpse.color = corpse.age < 0.12 ? FEEL.flashColor : undefined
  }
  world.corpses = world.corpses.filter((corpse) => corpse.age < corpse.span)

  for (const p of world.particles) {
    p.x += p.vx * dt
    p.z += p.vz * dt
    if (p.rise) {
      p.lift = (p.lift ?? 0) + p.rise * dt
      p.rise += 5 * dt
    }
    if (p.swirl) {
      const s = p.swirl
      s.angle += s.spin * dt
      s.radius = Math.max(0, s.radius - 0.5 * dt)
      p.x = s.cx + Math.cos(s.angle) * s.radius
      p.z = s.cz + Math.sin(s.angle) * s.radius
    }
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

// A small puff of dust kicked up under a foot, drifting back from where the walker is heading
function puff(x: number, z: number, heading: number, size: number, color = '#b8a58a') {
  if (world.particles.length >= particleLimit()) return
  const life = 0.35 + Math.random() * 0.25
  world.particles.push({
    x: x + (Math.random() - 0.5) * size,
    z: z + (Math.random() - 0.5) * size * 0.6,
    vx: -Math.cos(heading) * 0.6 + (Math.random() - 0.5) * 0.8,
    vz: -Math.sin(heading) * 0.6 - 0.2 + (Math.random() - 0.5) * 0.8,
    life, maxLife: life, size, radius: size, color,
  })
}

let playerStride = 0

function movePlayer(dt: number) {
  const axis = readAxis()
  const speed = PLAYER.speed * stats().speed
  world.player.x += axis.x * speed * dt
  world.player.z += axis.z * speed * dt
  if (axis.x || axis.z) {
    world.player.angle = Math.atan2(axis.z, axis.x)
    playerStride += speed * dt
    if (playerStride > 0.9) {
      playerStride = 0
      puff(world.player.x, world.player.z + world.player.radius * 0.5, world.player.angle, 0.14)
    }
  } else playerStride = 0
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
  // A ring flashes at its feet just before it dashes, so the rush can be seen coming
  if (enemy.timer < CHARGE.warn && !enemy.warned && distance(enemy, world.player) < 14) {
    enemy.warned = true
    flash(enemy.x, enemy.z, 'ring', Math.max(0.9, enemy.radius * 2.2))
  }
  if (enemy.timer > 0) return
  enemy.warned = false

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
      // Shooters hold their distance
      if (enemy.def.keep && distance(enemy, world.player) < enemy.def.keep) break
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

const FLOATERS = new Set(['bat', 'wisp', 'wraith', 'imp', 'whelp', 'boss_dragon', 'boss-dragon', 'boss_lich', 'boss-lich'])

function moveEnemies(dt: number) {
  const { enemies, player } = world
  // Enemies run on a faster clock while a boss is around, the boss itself does not
  const rush = world.enraged ? AGGRO.speed : 1
  enemies.forEach((enemy) => {
    const { x, z } = enemy
    // A winding-up attacker stands still
    if ((enemy.pause ?? 0) > 0) {
      enemy.pause = Math.max(0, enemy.pause! - dt)
      return
    }
    const slowed = (enemy.slow ?? 0) > 0
    if (slowed) enemy.slow = Math.max(0, enemy.slow! - dt)
    moveEnemy(enemy, (enemy.def.boss ? dt : dt * rush) * (slowed ? 0.4 : 1))
    // Walkers near the hero kick up dust; fliers and ghosts do not touch the ground, and a boss stomps up a bigger cloud
    if (!FLOATERS.has(enemy.def.sprite ?? '') && distance(enemy, player) < 16) {
      enemy.stride = (enemy.stride ?? 0) + Math.hypot(enemy.x - x, enemy.z - z)
      if (enemy.stride > enemy.radius * 2.4) {
        enemy.stride = 0
        puff(enemy.x, enemy.z + enemy.radius * 0.4, Math.atan2(enemy.z - z, enemy.x - x), enemy.def.boss ? 0.4 : 0.09 + enemy.radius * 0.12)
        if (enemy.def.boss) puff(enemy.x, enemy.z + enemy.radius * 0.4, 0, 0.3)
      }
    }
    // Sprites face where the enemy is going, and keep the last heading when it stands still
    if (enemy.x !== x || enemy.z !== z) enemy.angle = Math.atan2(enemy.z - z, enemy.x - x)
  })

  // Marchers that flew past are gone without a drop; the rest keep their formation
  world.enemies = enemies.filter(
    (enemy) => !marching(enemy) || distance(enemy, player) < FORMATION.despawn,
  )

  separate(world.enemies.filter((enemy) => !marching(enemy)))
}

// What each shot leaves behind it as it flies: a rolling boulder kicks up dust, a thrown blade sheds glints, bolts shed sparks
const TRAILS: Record<string, { color: string[]; size: number; rate: number }> = {
  orb: { color: ['#a89880', '#7d6f60', '#c4b49c'], size: 0.1, rate: 0.6 },
  swordthrow: { color: ['#e8f0f8', '#9fd0ff'], size: 0.12, rate: 0.7 },
  pulse: { color: ['#8fe8ff', '#ffffff'], size: 0.1, rate: 0.5 },
  arrow: { color: ['#ffe9b0'], size: 0.07, rate: 0.35 },
  ricochet: { color: ['#ffb070'], size: 0.08, rate: 0.5 },
  barrage: { color: ['#ffe9b0'], size: 0.06, rate: 0.25 },
}

function trail(bullet: Bullet) {
  const look = TRAILS[bullet.kind]
  if (!look || world.particles.length >= particleLimit() || Math.random() > look.rate) return
  const life = 0.3 + Math.random() * 0.25
  const size = look.size * (0.7 + Math.random() * 0.6)
  const back = 1.5 + Math.random()
  const angle = bullet.angle ?? 0
  world.particles.push({
    x: bullet.x - Math.cos(angle) * bullet.radius * 0.8 + (Math.random() - 0.5) * 0.25,
    z: bullet.z - Math.sin(angle) * bullet.radius * 0.8 + (Math.random() - 0.5) * 0.25,
    vx: -Math.cos(angle) * back * 0.4 + (Math.random() - 0.5), vz: -Math.sin(angle) * back * 0.4 + (Math.random() - 0.5),
    life, maxLife: life, size, radius: size, color: look.color[Math.floor(Math.random() * look.color.length)],
  })
}

function updateNumbers(dt: number) {
  for (const n of world.numbers) n.age += dt
  world.numbers = world.numbers.filter((n) => n.age < NUMBER_LIFE)
}

function updateEffects(dt: number) {
  updateNumbers(dt)
  for (const bullet of world.bullets) {
    trail(bullet)
    if (bullet.boomerang) comeBack(bullet)
    if (bullet.homing > 0) steer(bullet, dt)
    bullet.x += bullet.vx * dt
    bullet.z += bullet.vz * dt
    bullet.life -= dt
  }

  for (const zone of world.zones) {
    zone.life -= dt
    zone.age += dt
    // The falling rock sheds embers
    if (zone.color === COLORS.strike && zone.age < zone.wait && world.particles.length < particleLimit()) {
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
    credit(zone.weapon ?? '')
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
    if (zone.stun) {
      for (const target of caught) {
        if (!isEnemy(target)) continue
        // A boss cannot be held still, it is only slowed
        if (target.def.boss) target.slow = Math.max(target.slow ?? 0, zone.stun)
        else target.pause = Math.max(target.pause ?? 0, zone.stun)
      }
    }
  }
  world.zones = world.zones.filter((zone) => zone.life > 0)

  for (const beam of world.beams) beam.life -= dt
  world.beams = world.beams.filter((beam) => beam.life > 0)
}

// A thrown blade turns round half way and flies back to the hero, cutting the same enemies again
function comeBack(bullet: Bullet) {
  if (bullet.life > (bullet.span ?? 0) / 2) return
  if (!bullet.back) {
    bullet.back = true
    bullet.hit.clear()
    bullet.bounce = 0
    bullet.pierce = 99
  }
  const { player } = world
  if (distance(bullet, player) < 0.7) {
    bullet.life = 0
    return
  }
  const speed = Math.hypot(bullet.vx, bullet.vz)
  bullet.angle = Math.atan2(player.z - bullet.z, player.x - bullet.x)
  bullet.vx = Math.cos(bullet.angle) * speed
  bullet.vz = Math.sin(bullet.angle) * speed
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

// A defeated enemy comes apart into motes that spiral up and away, faster and faster, as if a beam drew them up
function drawnUp(x: number, z: number, radius: number, color: string, count: number) {
  for (let i = 0; i < count && world.particles.length < particleLimit(); i++) {
    const life = 0.8 + Math.random() * 0.6
    const size = 0.07 + Math.random() * 0.09
    const angle = Math.random() * Math.PI * 2
    const ring = radius * (0.3 + Math.random() * 0.7)
    world.particles.push({
      x: x + Math.cos(angle) * ring, z: z + Math.sin(angle) * ring, vx: 0, vz: 0,
      life, maxLife: life, size, radius: size,
      color: i % 3 === 0 ? '#ffffff' : color,
      lift: radius * Math.random() * 0.8, rise: 0.4 + Math.random() * 0.8,
      swirl: { cx: x, cz: z, angle, radius: ring, spin: (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 3) },
    })
  }
}

function onEnemyDeath({ x, z, def, radius, angle }: Enemy) {
  if (def.sprite && !def.chest && world.corpses.length < 80) {
    world.corpses.push({ x, z, radius, angle, sprite: def.sprite, age: 0, span: def.boss ? 1.6 : 0.9 })
  }
  burst(x, z, def.color, def.boss ? 40 : def.chest ? 14 : 6)
  drawnUp(x, z, radius, def.color, def.boss ? 36 : def.chest ? 14 : 9)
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

    // A far shot hits harder: a sniper's arrow gains up to its ramp over twelve units of flight
    const flown = bullet.ramp ? Math.min(1, Math.hypot(bullet.x - (bullet.ox ?? bullet.x), bullet.z - (bullet.oz ?? bullet.z)) / 12) : 0
    credit(bullet.kind)
    damage(target, bullet.damage * (1 + (bullet.ramp ?? 0) * flown), bullet)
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
    } else if (bullet.pierce-- <= 0) {
      // A shot that cannot pierce any more breaks on the enemy it hit
      bullet.life = 0
      if (bullet.kind === 'orb') {
        // A boulder bursts into rock and a ring of dust, and the ground jolts
        burst(bullet.x, bullet.z, '#8a7f74', 14)
        burst(bullet.x, bullet.z, '#c4b49c', 8)
        flash(bullet.x, bullet.z, 'ring', Math.max(1.2, bullet.splash * 0.9))
        world.shake = Math.max(world.shake, FEEL.crateShake * 0.8)
      } else burst(bullet.x, bullet.z, COLORS.shard, 7)
    }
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
  const leveled = game().level > before
  sfx(leveled ? 'levelUp' : 'gem')
  burst(player.x, player.z, leveled ? '#ffe27a' : COLORS.gem, leveled ? 24 : 4)
  if (leveled) flash(player.x, player.z, 'ring', 2.6)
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
  const near = world.enemies.filter((enemy) => touching(enemy, world.player))
  const touch = near.reduce((sum, enemy) => sum + enemy.def.damage, 0)
  if (!touch) return
  world.lastHitBy = enemyName(near.reduce((a, b) => (b.def.damage > a.def.damage ? b : a)).def)

  const capped = Math.min(touch, maxHpOf(game().levels) * CONTACT.maxShare)
  world.shake = Math.max(world.shake, FEEL.hitShake)
  world.sinceHit = 0
  game().hurt(capped * stats().armor * dt)
  if (world.particles.length < particleLimit() - 6 && Math.random() < 0.25) burst(world.player.x, world.player.z, '#ff5a5a', 2)
  sfx(game().status === 'dead' ? 'death' : 'hurt')
}

function advanceClock(dt: number) {
  world.time += dt
  const seconds = Math.floor(world.time)
  const ticked = seconds !== game().time
  if (ticked || world.kills !== game().kills) {
    game().setClock(seconds, world.kills)
    // Every few seconds, so a closed tab loses little
    if (ticked && seconds % 5 === 0) game().saveCheckpoint()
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
  updateEnemyAttacks(dt)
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

// Picks the last run up again where the checkpoint left it, on a fresh field
export function resumeRun() {
  const cp = game().checkpoint
  if (!cp) return
  seedRandom(cp.seed)
  resetWorld()
  world.time = cp.time
  world.kills = cp.kills
  world.stageStart = cp.stageSince
  game().resume()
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
