import { enemyName } from '../data/enemies'
import type { AttackDef } from '../data/enemies'
import { FEEL } from './config'
import { sfx } from './audio'
import { burst, game, stats } from './combat'
import { random } from './rng'
import { distance } from './utils'
import { world } from './world'
import type { Enemy, Hazard } from './world'

const WINDUP = 0.9
const SHOT_LIFE = 3

// Enemy attacks hit harder deeper into the run, a little less than their health grows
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

// A flash of light at the attacker. Casts show a ring, a bite or swing shows a blade sweep toward the player
export function flash(x: number, z: number, kind: 'slash' | 'ring', radius: number, angle = 0) {
  const span = kind === 'slash' ? 0.32 : 0.45
  world.flashes.push({ x, z, radius, angle, kind, age: 0, span, wait: 0, life: span })
}

function shoot(enemy: Enemy, attack: AttackDef, angle: number) {
  const speed = attack.speed ?? 7
  world.shots.push({
    x: enemy.x,
    z: enemy.z,
    radius: attack.size ?? 0.35,
    color: attack.color ?? '#ff6a3a',
    vx: Math.cos(angle) * speed,
    vz: Math.sin(angle) * speed,
    life: SHOT_LIFE,
    damage: attack.damage,
    by: enemyName(enemy.def),
  })
}

function fire(enemy: Enemy, attack: AttackDef) {
  const { player } = world
  const aim = Math.atan2(player.z - enemy.z, player.x - enemy.x)
  const count = attack.count ?? 1
  enemy.cast = { kind: 'attack', angle: aim, age: 0 }
  // Sparks in the shot's color and a ring where it leaves the caster, bigger for a slam or a boss
  const color = attack.color ?? '#ff6a3a'
  flash(enemy.x, enemy.z, 'ring', Math.max(0.7, enemy.radius * (attack.kind === 'slam' ? 2.2 : 1.4)))
  burst(enemy.x + Math.cos(aim) * enemy.radius, enemy.z + Math.sin(aim) * enemy.radius, color, attack.kind === 'slam' ? 14 : 6)

  switch (attack.kind) {
    case 'shot':
      shoot(enemy, attack, aim)
      sfx('shoot')
      break
    case 'fan':
      for (let i = 0; i < count; i++) shoot(enemy, attack, aim + (i - (count - 1) / 2) * 0.28)
      sfx('shoot')
      break
    case 'ring': {
      const turn = random() * Math.PI
      for (let i = 0; i < count; i++) shoot(enemy, attack, turn + (i / count) * Math.PI * 2)
      sfx('frost')
      break
    }
    case 'slam':
      hazard(enemy.x, enemy.z, attack.size ?? 2.5, attack.damage, WINDUP, enemyName(enemy.def))
      enemy.pause = WINDUP + 0.3
      sfx('swing')
      break
    case 'rain':
      for (let i = 0; i < count; i++) {
        // The first lands where the player stands, the rest around it
        const angle = random() * Math.PI * 2
        const far = i === 0 ? 0 : 2 + random() * 3.5
        hazard(
          player.x + Math.cos(angle) * far,
          player.z + Math.sin(angle) * far,
          attack.size ?? 1.6,
          attack.damage,
          WINDUP + i * 0.18,
          enemyName(enemy.def),
        )
      }
      enemy.pause = 0.6
      sfx('whistle')
      break
  }
}

// Every enemy with attacks counts its cooldowns down and uses whichever is ready and in range
function runAttacks(dt: number) {
  for (const enemy of world.enemies) {
    const attacks = enemy.def.attacks
    if (!attacks) continue

    enemy.atk ??= attacks.map((attack) => attack.every * (0.3 + random() * 0.7))
    const away = distance(enemy, world.player)
    attacks.forEach((attack, i) => {
      enemy.atk![i] -= dt
      if (enemy.atk![i] > 0 || away > attack.range || (enemy.pause ?? 0) > 0) return
      enemy.atk![i] = attack.every * (0.85 + random() * 0.3)
      fire(enemy, attack)
    })
  }
}

function land(h: Hazard) {
  h.done = true
  const big = h.radius >= 2.5
  sfx(big ? 'boom' : 'bash')
  burst(h.x, h.z, '#ff7a3a', big ? 18 : 8)
  if (big) world.shake = Math.max(world.shake, FEEL.crateShake)
  if (distance(h, world.player) < h.radius + world.player.radius * 0.5) hurtPlayer(h.damage, h.by ?? 'A blast')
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
    if (shot.life <= 0) burst(shot.x, shot.z, shot.color ?? '#ff6a3a', 5)
  }
  world.shots = world.shots.filter((shot) => shot.life > 0)
}

export function updateEnemyAttacks(dt: number) {
  runAttacks(dt)
  moveShots(dt)
  for (const h of world.hazards) {
    h.age += dt
    if (!h.done && h.age >= h.wait) land(h)
  }
  world.hazards = world.hazards.filter((h) => h.age < h.span)
  for (const f of world.flashes) {
    f.age += dt
    f.life = f.span - f.age
  }
  world.flashes = world.flashes.filter((f) => f.life > 0)
}
