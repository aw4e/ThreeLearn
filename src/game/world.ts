import type { EnemyDef } from '../data/enemies'
import { CRATE, PLAYER } from './config'
import type { Body } from './utils'

// Anything weapons can damage
export interface Mortal extends Body {
  hp: number
  maxHp: number
  flash: number
}

// vx and vz are the heading of marchers and the locked direction of a dash
export interface Enemy extends Mortal {
  def: EnemyDef
  vx: number
  vz: number
  timer: number
  dash: boolean
  // Seconds left of being slowed
  slow?: number
  // Cooldowns of its attacks, and seconds it stands still winding one up
  atk?: number[]
  pause?: number
  // Distance walked since the last puff of dust under its feet
  stride?: number
  // A charger has shown its warning and is about to dash
  warned?: boolean
}

// What is left of a defeated enemy: its model, drawn rising and shrinking until its time runs out
export interface Corpse extends Body {
  sprite: string
  age: number
  span: number
}

export interface Bullet extends Body {
  // Id of the weapon that fired it, picks the sprite
  kind: string
  vx: number
  vz: number
  life: number
  damage: number
  pierce: number
  // Perks of the weapon that fired it
  bounce: number
  homing: number
  splash: number
  hit: Set<Mortal>
  // A thrown blade flies out and comes back to the hero, back marks the way home
  boomerang?: boolean
  back?: boolean
  span?: number
  // Damage grows the farther the shot has flown, up to this extra share
  ramp?: number
  ox?: number
  oz?: number
}

export interface Gem extends Body {
  value: number
}

export interface Particle extends Body {
  vx: number
  vz: number
  life: number
  maxLife: number
  size: number
  // Climbs faster and faster, as if drawn up by a beam
  rise?: number
  // Circles a point while it climbs, narrowing as it goes
  swirl?: { cx: number; cz: number; angle: number; radius: number; spin: number }
}

// Damages enemies inside once its timer runs out, then again every tick
export interface Zone extends Body {
  life: number
  // Seconds since it appeared, how long it lasts in all and how long it waits before the hit
  age: number
  span: number
  wait: number
  timer: number
  tick: number
  damage: number
  // Enemies it hits are slowed for this long, and a minor one is a fragment of a bigger blast
  slow?: number
  minor?: boolean
  // Enemies it hits stand dazed for this long, bosses only slow down
  stun?: number
  // Id of the weapon that made it, so the damage it does is credited
  weapon?: string
}

// A shot fired by an enemy, which hurts the player on touch
export interface EnemyShot extends Body {
  vx: number
  vz: number
  life: number
  damage: number
  // Name of the enemy that fired it
  by?: string
}

// A marked circle on the ground that hurts the player inside it when its wait is over
export interface Hazard extends Body {
  damage: number
  age: number
  wait: number
  span: number
  done: boolean
  by?: string
}

// A short flash around an enemy attack: a blade sweep for a bite or swing, a ring for a cast
export interface Flash extends Body {
  kind: 'slash' | 'ring'
  age: number
  span: number
  wait: number
  life: number
}

// A number that floats up from an enemy that was hit. Hits on the same enemy in quick
// succession add up into one number.
export interface Floater {
  x: number
  z: number
  amount: number
  age: number
  big: boolean
  target: Mortal
}

// A bolt of lightning drawn for a moment between points
export interface Beam {
  points: { x: number; z: number }[]
  life: number
  maxLife: number
}

// Something to do a little later, like the second ring of a blast
export interface Later {
  at: number
  run: () => void
}

// The land turning into the next stage: a wave spreads from where the boss fell
export interface Transition {
  from: number
  x: number
  z: number
  age: number
}

// Mutable state read every frame by systems and renderers, kept outside React
const createWorld = () => ({
  // Starts facing the camera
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
  // Defeated enemies that are still being drawn up and away
  corpses: [] as Corpse[],
  numbers: [] as Floater[],
  // Damage dealt by each weapon this run, and what last hurt the hero
  damageBy: {} as Record<string, number>,
  lastHitBy: '',
  // How far the clock is into the next step, from 0 to 1, for drawing between steps
  alpha: 1,
  // Counts drawn frames, so work shared by several layers is done once per frame
  frame: 0,
  transition: null as Transition | null,
  shake: 0,
  // The first crate waits a full interval instead of appearing at the start
  timers: { crate: CRATE.interval } as Record<string, number>,
  time: 0,
  stageStart: 0,
  sinceHit: 0,
  enraged: false,
  kills: 0,
})

export const world = createWorld()

export const resetWorld = () => Object.assign(world, createWorld())

// Called before every step. Frames rarely land exactly on a step, so bodies are drawn
// somewhere between where they were and where they are now.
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
