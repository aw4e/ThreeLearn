import { COLORS, WEAPON } from '../config/game'
import {
  addZone,
  angleBetween,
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
import { sfx } from '../platform/audio'
import { random } from '../lib/rng'
import { nearest, touching } from '../lib/math'
import { world } from './world'
import { owned, weaponStats } from './upgrades'
import type {
  Mortal,
  Point,
  WeaponBehavior,
  WeaponBehaviorKind,
  WeaponStats,
  WeaponStyle,
} from '../types'

const STYLES: Record<string, WeaponStyle> = {
  pulse: { volley: true },
  orb: { aim: 'strongest' },
  arrow: { ramp: 0.8 },
  ricochet: { aim: 'random' },
  barrage: { spread: 0.3, life: 0.7 },
  swordthrow: { boomerang: true, life: 1.6, pierce: 99 },
}

const TAU = Math.PI * 2
const VOLLEY_GAP = 0.09
const MELEE_ECHO_GAP = 0.22
const CHAIN_ECHO_GAP = 0.3
const AURA_ECHO_GAP = 0.35
const CHAIN_FALLOFF = 0.85
const SWING_LIFE = 0.35
const SCATTER_DISTANCE = 3.5
const CROWD_RADIUS = 3

const slowOf = (weapon: WeaponStats) => weapon.slow || undefined

const attackSound = (id: string) => sfx(id === 'bash' ? 'bash' : 'shoot')

function castToward(id: string, target: Point) {
  cast(id, angleBetween(world.player, target))
}

function pickTarget(style: WeaponStyle): Mortal | undefined {
  const near = inRange(hittable())
  if (style.aim === 'random') {
    return near[Math.floor(random() * near.length)]
  }
  if (style.aim === 'strongest') {
    return near.reduce<Mortal | undefined>((top, t) => (!top || t.hp > top.hp ? t : top), undefined)
  }
  return nearest(hittable(), world.player, WEAPON.range)
}

function fireBullet(id: string, weapon: WeaponStats, style: WeaponStyle, angle: number) {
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
  if (!ready(id, dt, weapon.cooldown)) {
    return
  }

  const { player } = world
  const style = STYLES[id] ?? {}
  const target = pickTarget(style)
  if (!target) {
    return
  }
  sfx('shoot')

  const aim = angleBetween(player, target)
  cast(id, aim)
  for (let i = 0; i < weapon.count; i++) {
    if (style.volley) {
      if (i === 0) {
        fireBullet(id, weapon, style, aim)
      } else {
        later(VOLLEY_GAP * i, () => fireBullet(id, weapon, style, aim))
      }
    } else {
      fireBullet(
        id,
        weapon,
        style,
        aim + (i - (weapon.count - 1) / 2) * (style.spread ?? WEAPON.spread),
      )
    }
  }
}

const orbit: WeaponBehavior = (id, weapon, dt) => {
  const ring = (count: number, reach: number, turn: number) =>
    Array.from({ length: count }, (_, i) => {
      const angle = turn * world.time * weapon.speed + (i * TAU) / count
      return {
        x: world.player.x + Math.cos(angle) * reach,
        z: world.player.z + Math.sin(angle) * reach,
        radius: weapon.size,
        angle: turn > 0 ? angle : angle + Math.PI,
      }
    })
  const reach = WEAPON.orbitRadius * stats().area

  const blades = [...ring(weapon.count, reach, 1), ...ring(weapon.echo, reach * 1.7, -1)]
  world.blades.push(...blades)

  if (!ready(id, dt, weapon.cooldown)) {
    return
  }
  const hit = hittable().filter((target) => blades.some((blade) => touching(blade, target)))
  hurtEnemies(hit, weapon.damage)
}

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

function swing(id: string, weapon: WeaponStats, aim: number) {
  const { player } = world
  const reach = weapon.size * (id === 'bash' ? 0.6 : 0.55)
  for (let i = 0; i < weapon.count; i++) {
    const angle = aim + i * Math.PI
    addZone(player.x + Math.cos(angle) * reach, player.z + Math.sin(angle) * reach, {
      radius: weapon.size,
      damage: weapon.damage,
      life: SWING_LIFE,
      color: ZONE_COLORS[id],
      angle,
      slow: id === 'bash' ? undefined : slowOf(weapon),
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

const melee: WeaponBehavior = (id, weapon, dt) => {
  if (!ready(id, dt, weapon.cooldown)) {
    return
  }

  const { player } = world
  const target = nearest(hittable(), player, weapon.size + 2)
  if (!target) {
    return
  }
  const aim = angleBetween(player, target)
  cast(id, aim)
  attackSound(id)
  swing(id, weapon, aim)
  for (let k = 1; k <= weapon.echo; k++) {
    later(MELEE_ECHO_GAP * k, () => {
      attackSound(id)
      swing(id, weapon, aim)
    })
  }
}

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
    amount *= CHAIN_FALLOFF
    from = target
    target = nearest(
      hittable().filter((t) => !hit.has(t)),
      target,
      weapon.size,
    )
  }
  world.beams.push({ points, life: 0.28, maxLife: 0.28 })
  sfx('zap')
}

const chain: WeaponBehavior = (id, weapon, dt) => {
  if (!ready(id, dt, weapon.cooldown)) {
    return
  }

  const { player } = world
  const first = nearest(hittable(), player, weapon.size + 2)
  if (!first) {
    return
  }
  castToward(id, first)
  zap(weapon, first)
  for (let k = 1; k <= weapon.echo; k++) {
    later(CHAIN_ECHO_GAP * k, () => {
      const next = nearest(hittable(), world.player, weapon.size + 2)
      if (next) {
        zap(weapon, next)
      }
    })
  }
}

const plant: WeaponBehavior = (id, weapon, dt) => {
  if (!ready(id, dt, weapon.cooldown)) {
    return
  }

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
      const angle = random() * TAU
      x += Math.cos(angle) * SCATTER_DISTANCE
      z += Math.sin(angle) * SCATTER_DISTANCE
    }
    addZone(x, z, {
      radius: weapon.size,
      damage: weapon.damage,
      life: weapon.duration,
      tick: id === 'trap' ? 0.6 : WEAPON.zoneTick,
      color: ZONE_COLORS[id],
      slow: slowOf(weapon),
    })
  }
}

const aura: WeaponBehavior = (id, weapon, dt) => {
  if (!ready(id, dt, weapon.cooldown)) {
    return
  }

  cast(id, world.player.angle ?? 0)
  const ring = (grow: number) => {
    if (id === 'frost') {
      sfx('frost')
    }
    addZone(world.player.x, world.player.z, {
      radius: weapon.size * grow,
      damage: weapon.damage,
      life: WEAPON.pulseLife,
      color: ZONE_COLORS[id],
      slow: slowOf(weapon),
    })
  }
  ring(1)
  for (let k = 1; k <= weapon.echo; k++) {
    later(AURA_ECHO_GAP * k, () => ring(1 + 0.2 * k))
  }
}

function crowded(count: number): Mortal[] {
  const near = inRange(hittable())
  const score = (t: Mortal) =>
    near.filter((o) => Math.hypot(o.x - t.x, o.z - t.z) < CROWD_RADIUS).length
  const picked: Mortal[] = []
  for (const t of [...near].sort((a, b) => score(b) - score(a))) {
    if (picked.length >= count) {
      break
    }
    if (picked.every((p) => Math.hypot(p.x - t.x, p.z - t.z) > CROWD_RADIUS)) {
      picked.push(t)
    }
  }
  return picked
}

const pool: WeaponBehavior = (id, weapon, dt) => {
  if (!ready(id, dt, weapon.cooldown)) {
    return
  }

  const targets = id === 'poison' ? crowded(weapon.count) : randomTargets(weapon.count)
  if (targets.length) {
    castToward(id, targets[0])
  }
  targets.forEach(({ x, z }) => {
    const options = {
      radius: weapon.size,
      damage: weapon.damage,
      life: weapon.duration,
      tick: WEAPON.zoneTick,
      color: ZONE_COLORS[id],
      slow: slowOf(weapon),
    }
    addZone(x, z, options)

    for (let k = 0; k < weapon.cluster; k++) {
      const angle = random() * TAU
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
  if (!ready(id, dt, weapon.cooldown)) {
    return
  }

  const targets = randomTargets(weapon.count)
  if (targets.length) {
    castToward(id, targets[0])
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

    for (let k = 0; k < weapon.cluster; k++) {
      const angle = random() * TAU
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

const BEHAVIORS: Record<WeaponBehaviorKind, WeaponBehavior> = {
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
