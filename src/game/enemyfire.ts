import { enemyName } from '../data/enemies'
import { FEEL } from '../config/game'
import { sfx } from '../platform/audio'
import { angleBetween, burst, game, stats } from './combat'
import { random } from '../lib/rng'
import { distance } from '../lib/math'
import { world } from './world'
import type { AttackDef, Enemy, Hazard } from '../types'

const TAU = Math.PI * 2
const WINDUP = 0.9
const SHOT_LIFE = 3
const SHOT_COLOR = '#ff6a3a'
const SHOT_SPEED = 7
const SHOT_SIZE = 0.35
const FAN_SPREAD = 0.28
const BIG_BLAST_RADIUS = 2.5
// shooters stop and glow this long before they fire, so a shot never comes out of nowhere
const AIM_WINDUP = 0.4
const AIMED = new Set(['shot', 'fan', 'ring'])

const power = () => 1 + game().stage * 0.12

function hurtPlayer(amount: number, by: string) {
  world.lastHitBy = by
  world.shake = Math.max(world.shake, FEEL.hitShake)
  world.sinceHit = 0
  game().hurt(amount * power() * stats().armor)
  sfx('hurt')
}

function hazard(x: number, z: number, radius: number, damage: number, wait: number, by: string) {
  world.hazards.push({ x, z, radius, damage, age: 0, wait, span: wait + 0.4, done: false, by })
}

export function flash(x: number, z: number, kind: 'slash' | 'ring', radius: number, angle = 0) {
  const span = kind === 'slash' ? 0.32 : 0.45
  world.flashes.push({ x, z, radius, angle, kind, age: 0, span, wait: 0, life: span })
}

function shoot(enemy: Enemy, attack: AttackDef, angle: number) {
  const speed = attack.speed ?? SHOT_SPEED
  world.shots.push({
    x: enemy.x,
    z: enemy.z,
    radius: attack.size ?? SHOT_SIZE,
    color: attack.color ?? SHOT_COLOR,
    vx: Math.cos(angle) * speed,
    vz: Math.sin(angle) * speed,
    life: SHOT_LIFE,
    damage: attack.damage,
    by: enemyName(enemy.def),
  })
}

function fire(enemy: Enemy, attack: AttackDef) {
  const { player } = world
  const by = enemyName(enemy.def)
  const aim = angleBetween(enemy, player)
  const count = attack.count ?? 1
  enemy.cast = { kind: 'attack', angle: aim, age: 0 }

  const color = attack.color ?? SHOT_COLOR
  const slam = attack.kind === 'slam'
  flash(enemy.x, enemy.z, 'ring', Math.max(0.7, enemy.radius * (slam ? 2.2 : 1.4)))
  burst(
    enemy.x + Math.cos(aim) * enemy.radius,
    enemy.z + Math.sin(aim) * enemy.radius,
    color,
    slam ? 14 : 6,
  )

  switch (attack.kind) {
    case 'shot':
      shoot(enemy, attack, aim)
      sfx('shoot')
      break
    case 'fan':
      for (let i = 0; i < count; i++) {
        shoot(enemy, attack, aim + (i - (count - 1) / 2) * FAN_SPREAD)
      }
      sfx('shoot')
      break
    case 'ring': {
      const turn = random() * Math.PI
      for (let i = 0; i < count; i++) {
        shoot(enemy, attack, turn + (i / count) * TAU)
      }
      sfx('frost')
      break
    }
    case 'slam':
      hazard(enemy.x, enemy.z, attack.size ?? BIG_BLAST_RADIUS, attack.damage, WINDUP, by)
      enemy.pause = WINDUP + 0.3
      sfx('swing')
      break
    case 'rain':
      for (let i = 0; i < count; i++) {
        const angle = random() * TAU
        const far = i === 0 ? 0 : 2 + random() * 3.5
        hazard(
          player.x + Math.cos(angle) * far,
          player.z + Math.sin(angle) * far,
          attack.size ?? 1.6,
          attack.damage,
          WINDUP + i * 0.18,
          by,
        )
      }
      enemy.pause = 0.6
      sfx('whistle')
      break
  }
}

function runAttacks(dt: number) {
  for (const enemy of world.enemies) {
    const attacks = enemy.def.attacks
    if (!attacks) {
      continue
    }

    enemy.atk ??= attacks.map((attack) => attack.every * (0.3 + random() * 0.7))
    if (enemy.aiming) {
      enemy.aiming.left -= dt
      if (enemy.aiming.left <= 0) {
        fire(enemy, attacks[enemy.aiming.index])
        enemy.aiming = undefined
      }
      continue
    }
    const away = distance(enemy, world.player)
    attacks.forEach((attack, i) => {
      enemy.atk![i] -= dt
      if (enemy.aiming || enemy.atk![i] > 0 || away > attack.range || (enemy.pause ?? 0) > 0) {
        return
      }
      enemy.atk![i] = attack.every * (0.85 + random() * 0.3)
      if (!AIMED.has(attack.kind)) {
        fire(enemy, attack)
        return
      }
      enemy.aiming = { index: i, left: AIM_WINDUP }
      enemy.pause = Math.max(enemy.pause ?? 0, AIM_WINDUP)
      flash(enemy.x, enemy.z, 'ring', Math.max(0.6, enemy.radius * 1.1))
      burst(enemy.x, enemy.z, attack.color ?? SHOT_COLOR, 5)
    })
  }
}

function land(h: Hazard) {
  h.done = true
  const big = h.radius >= BIG_BLAST_RADIUS
  sfx(big ? 'boom' : 'bash')
  burst(h.x, h.z, '#ff7a3a', big ? 18 : 8)
  if (big) {
    world.shake = Math.max(world.shake, FEEL.crateShake)
  }
  if (distance(h, world.player) < h.radius + world.player.radius * 0.5) {
    hurtPlayer(h.damage, h.by ?? 'A blast')
  }
}

function moveShots(dt: number) {
  const { player } = world
  for (const shot of world.shots) {
    shot.x += shot.vx * dt
    shot.z += shot.vz * dt
    shot.life -= dt
    if (distance(shot, player) < shot.radius + player.radius * 0.7) {
      hurtPlayer(shot.damage, shot.by ?? 'A shot')
      shot.life = 0
    }
    if (shot.life <= 0) {
      burst(shot.x, shot.z, shot.color ?? SHOT_COLOR, 5)
    }
  }
  world.shots = world.shots.filter((shot) => shot.life > 0)
}

export function updateEnemyAttacks(dt: number) {
  runAttacks(dt)
  moveShots(dt)
  for (const h of world.hazards) {
    h.age += dt
    if (!h.done && h.age >= h.wait) {
      land(h)
    }
  }
  world.hazards = world.hazards.filter((h) => h.age < h.span)
  for (const f of world.flashes) {
    f.age += dt
    f.life = f.span - f.age
  }
  world.flashes = world.flashes.filter((f) => f.life > 0)
}
