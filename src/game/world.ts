import { CRATE, PLAYER } from '../config/game'
import type {
  Beam,
  Body,
  Bullet,
  Corpse,
  Enemy,
  EnemyShot,
  Flash,
  Floater,
  Gem,
  Hazard,
  Later,
  Mortal,
  Particle,
  Transition,
  Zone,
} from '../types'

const createWorld = () => ({
  player: { x: 0, z: 0, radius: PLAYER.radius, angle: Math.PI / 2 } as Body,
  enemies: [] as Enemy[],
  bullets: [] as Bullet[],
  gems: [] as Gem[],
  chests: [] as Body[],
  crates: [] as Mortal[],
  blades: [] as Body[],
  zones: [] as Zone[],
  shots: [] as EnemyShot[],
  hazards: [] as Hazard[],
  flashes: [] as Flash[],
  beams: [] as Beam[],
  later: [] as Later[],
  particles: [] as Particle[],

  corpses: [] as Corpse[],
  numbers: [] as Floater[],

  damageBy: {} as Record<string, number>,
  lastHitBy: '',

  alpha: 1,

  frame: 0,
  transition: null as Transition | null,
  shake: 0,
  hitstop: 0,

  timers: { crate: CRATE.interval } as Record<string, number>,
  time: 0,
  stageStart: 0,
  sinceHit: 0,
  enraged: false,
  kills: 0,
})

export const world = createWorld()

export const resetWorld = () => Object.assign(world, createWorld())

export function snapshot() {
  const keep = (body: Body) => {
    body.px = body.x
    body.pz = body.z
  }
  keep(world.player)
  world.enemies.forEach(keep)
  world.bullets.forEach(keep)
}

export const drawX = (body: Body) =>
  body.px === undefined ? body.x : body.px + (body.x - body.px) * world.alpha
export const drawZ = (body: Body) =>
  body.pz === undefined ? body.z : body.pz + (body.z - body.pz) * world.alpha
