import type { Behavior, WeaponStats } from '../data/upgrades'
import { COLORS, WEAPON } from './config'
import {
  addZone,
  cast,
  credit,
  damage,
  game,
  hittable,
  hurtEnemies,
  inRange,
  later,
  randomTargets,
  ready,
  stats,
} from './combat'
import type { Point } from './combat'
import { sfx } from './audio'
import { random } from './rng'
import { nearest, touching } from './utils'
import { world } from './world'
import type { Mortal } from './world'
import { owned, weaponStats } from './upgrades'

type WeaponBehavior = (id: string, stats: WeaponStats, dt: number) => void

// Every weapon behavior, and the loop that runs the weapons the hero owns
// What makes each shot weapon its own: who it aims at, how its shots leave and how far they fly
interface Style {
  aim?: 'strongest' | 'random'
  // Shots leave one after another in a line instead of a fan
  volley?: boolean
  spread?: number
  life?: number
  pierce?: number
  ramp?: number
  boomerang?: boolean
}

const STYLES: Record<string, Style> = {
  pulse: { volley: true },
  orb: { aim: 'strongest' },
  arrow: { ramp: 0.8 },
  ricochet: { aim: 'random' },
  barrage: { spread: 0.3, life: 0.7 },
  swordthrow: { boomerang: true, life: 1.6, pierce: 99 },
}

function pickTarget(style: Style): Mortal | undefined {
  const near = inRange(hittable())
  if (style.aim === 'random') return near[Math.floor(random() * near.length)]
  if (style.aim === 'strongest') return near.reduce<Mortal | undefined>((top, t) => (!top || t.hp > top.hp ? t : top), undefined)
  return nearest(hittable(), world.player, WEAPON.range)
}

function fireBullet(id: string, weapon: WeaponStats, style: Style, angle: number) {
  const { player } = world
  const life = style.life ?? WEAPON.bulletLife
  const x = player.x + Math.cos(angle) * 0.5
  const z = player.z + Math.sin(angle) * 0.5
  world.bullets.push({
    x,
    z,
    radius: weapon.size,
    kind: id,
    angle,
    vx: Math.cos(angle) * weapon.speed,
    vz: Math.sin(angle) * weapon.speed,
    life,
    damage: weapon.damage,
    pierce: Math.max(weapon.pierce, style.pierce ?? 0),
    bounce: weapon.bounce,
    homing: weapon.homing,
    splash: weapon.splash * stats().area,
    hit: new Set(),
    boomerang: style.boomerang,
    span: life,
    ramp: style.ramp,
    ox: x,
    oz: z,
  })
}

const projectile: WeaponBehavior = (id, weapon, dt) => {
  if (!ready(id, dt, weapon.cooldown)) return

  const { player } = world
  const style = STYLES[id] ?? {}
  const target = pickTarget(style)
  if (!target) return
  sfx('shoot')

  const aim = Math.atan2(target.z - player.z, target.x - player.x)
  cast(id, aim)
  for (let i = 0; i < weapon.count; i++) {
    if (style.volley) {
      // The first leaves now, the rest follow a breath apart along the same line
      if (i === 0) fireBullet(id, weapon, style, aim)
      else later(0.09 * i, () => fireBullet(id, weapon, style, aim))
    } else {
      fireBullet(id, weapon, style, aim + (i - (weapon.count - 1) / 2) * (style.spread ?? WEAPON.spread))
    }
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
      // A bash daze holds enemies still, a slash only cuts
      slow: id === 'bash' ? undefined : weapon.slow || undefined,
      stun: id === 'bash' ? weapon.slow * 0.7 : undefined,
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
      tick: id === 'trap' ? 0.6 : WEAPON.zoneTick,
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

// The enemies with the most others around them, each a little way from the ones already picked
function crowded(count: number): Mortal[] {
  const near = inRange(hittable())
  const score = (t: Mortal) => near.filter((o) => Math.hypot(o.x - t.x, o.z - t.z) < 3).length
  const picked: Mortal[] = []
  for (const t of [...near].sort((a, b) => score(b) - score(a))) {
    if (picked.length >= count) break
    if (picked.every((p) => Math.hypot(p.x - t.x, p.z - t.z) > 3)) picked.push(t)
  }
  return picked
}

const pool: WeaponBehavior = (id, weapon, dt) => {
  if (!ready(id, dt, weapon.cooldown)) return

  // Poison settles where enemies are packed, fire lands on whoever the dice pick
  const targets = id === 'poison' ? crowded(weapon.count) : randomTargets(weapon.count)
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

export function runWeapons(dt: number) {
  world.blades = []
  const bonus = stats()

  for (const { id, def, level } of owned(game().levels, 'weapon')) {
    credit(id)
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
