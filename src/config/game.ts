import type { Keys } from '../types'
export const PLAYER = { speed: 6, maxHp: 100, radius: 0.5, pickupRange: 3, regen: 0.5 }

export const WEAPON = {
  range: 12,
  bulletLife: 1.5,
  spread: 0.2,
  orbitRadius: 2.5,
  pulseLife: 0.5,
  zoneTick: 0.5,
  strikeDelay: 0.7,

  strikeAfter: 0.45,
}

export const ENEMY = { spawnDistance: 18, maxCount: 400, hpGrowth: 0.004 }

export const GEM = {
  radius: 0.25,
  pullSpeed: 12,

  mergeDistance: 30,
  mergeAbove: 150,
  cell: 6,

  tiers: [
    { value: 50, color: '#ff4d4d', scale: 3 },
    { value: 8, color: '#ffd24d', scale: 2.4 },
    { value: 3, color: '#b04dff', scale: 1.8 },
  ],
}

export const FEEL = {
  flash: 0.08,
  flashColor: '#ffffff',
  knockback: 0.35,
  hitShake: 0.25,
  crateShake: 0.3,
  bossShake: 0.9,
  shakeDecay: 1.8,
  shakeSize: 0.35,
  maxParticles: 600,
  particleSpeed: 4,
  particleLife: 0.5,
  // short freezes on big moments only, so ordinary hits never cost responsiveness
  hitstop: { elite: 0.06, chest: 0.07, boss: 0.14 },
  // how far the camera leads the player's movement, and how fast it catches up
  lead: 1.1,
  leadRate: 3,
  hitSquash: 0.16,
}

export const SHIELD = { delay: 4, rate: 0.25 }

export const AGGRO = { speed: 1.35, spawn: 1.6 }

export const CONTACT = { maxShare: 0.6 }

export const CHARGE = { walk: 2.5, dash: 0.7, boost: 4, flash: '#ffffff', warn: 0.45 }

export const NUMBER_LIFE = 0.9
export const FORMATION = { spacing: 1.2, swarmRadius: 2.5, lineOffset: 5, despawn: 45 }
export const CHEST = { radius: 0.5 }

export const CRATE = {
  radius: 0.7,
  hp: 8,
  interval: 20,
  max: 4,
  minDistance: 20,
  maxDistance: 32,
  despawnDistance: 55,
  healAmount: 0.35,
}

export const COLORS = {
  player: '#8c7bff',
  gem: '#4dd2ff',
  chest: '#ffd24d',
  crate: '#c8913a',
  bullet: '#ffd24d',
  blade: '#e8e8ff',
  pulse: '#4dd2ff',
  pool: '#ff7a2d',
  strike: '#ff4d4d',
  slash: '#bfe6ff',
  poison: '#5fe03a',
  rain: '#ffb02d',
  bash: '#ffe9a8',
  banner: '#ff8a5a',
  frost: '#a8e8ff',
  trap: '#cfd6dd',
  shard: '#ffd24d',
}

export const SKIP_HEAL = 0.1

export const XP = { base: 5, growth: 1.15 }
export const MYSTERY_CHANCE = 0.25
export const SLOTS = { weapon: 6, item: 4 }

export const CAMERA = {
  height: 9.6,
  distance: 11.5,
  fov: 40,
  minFov: 25,
  maxFov: 70,
  zoomStep: 0.03,
}
export const clampFov = (fov: number) => Math.min(CAMERA.maxFov, Math.max(CAMERA.minFov, fov))

export const DEFAULT_KEYS: Keys = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' }
export const RESERVED_KEYS = ['Escape', 'KeyP', 'KeyM']

export const CAMERA_TILT = Math.atan2(CAMERA.height, CAMERA.distance)

export const TRANSITION = { speed: 22, duration: 3.4, edge: 4 }

export const FOG = { near: 40, far: 130 }

// 60 simulation steps a second, drawn with interpolation; at 120 the horde simulation alone
// took most of a low-end frame
export const TIMESTEP = { dt: 1 / 60, maxSteps: 5 }

export const xpToNext = (level: number) => Math.round(XP.base * XP.growth ** (level - 1))
