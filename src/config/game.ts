export const PLAYER = { speed: 6, maxHp: 100, radius: 0.5, pickupRange: 3, regen: 0.5 }

export const WEAPON = {
  range: 12,
  bulletLife: 1.5,
  spread: 0.2,
  orbitRadius: 2.5,
  pulseLife: 0.5,
  zoneTick: 0.5,
  strikeDelay: 0.7,
  // How long the blast of a strike stays visible after it lands
  strikeAfter: 0.45,
}

export const ENEMY = { spawnDistance: 18, maxCount: 400, hpGrowth: 0.004 }

export const GEM = {
  radius: 0.25,
  pullSpeed: 12,
  // Gems farther than mergeDistance fuse per cell once more than mergeAbove exist
  mergeDistance: 30,
  mergeAbove: 150,
  cell: 6,
  // Worth at least value gets the color, bigger gems for tougher enemies
  tiers: [
    { value: 50, color: '#ff4d4d', scale: 3 },
    { value: 8, color: '#ffd24d', scale: 2.4 },
    { value: 3, color: '#b04dff', scale: 1.8 },
  ],
}

// Game feel: hit flash, knockback, particles and screen shake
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
}

// The shield refills after delay seconds without damage, rate is a share of max per second
export const SHIELD = { delay: 4, rate: 0.25 }

// While a boss is alive everyone else moves and spawns this many times faster
export const AGGRO = { speed: 1.35, spawn: 1.6 }

// Crowds can hurt at most this share of max HP per second, so a swarm never kills instantly
export const CONTACT = { maxShare: 0.6 }

export const CHARGE = { walk: 2.5, dash: 0.7, boost: 4, flash: '#ffffff', warn: 0.45 }

// How long a damage number floats
export const NUMBER_LIFE = 0.9
export const FORMATION = { spacing: 1.2, swarmRadius: 2.5, lineOffset: 5, despawn: 45 }
export const CHEST = { radius: 0.5 }

// Breakable crates: hit them with any weapon, then they heal or offer an upgrade.
// They spawn off screen, so the player has to go looking for them.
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

// Giving up an offer restores this share of max health
export const SKIP_HEAL = 0.1

export const XP = { base: 5, growth: 1.15 }
export const MYSTERY_CHANCE = 0.25
export const SLOTS = { weapon: 6, item: 4 }

// A camera at about 40 degrees, low enough that upright models keep their shape
export const CAMERA = { height: 9.6, distance: 11.5, fov: 40, minFov: 25, maxFov: 70, zoomStep: 0.03 }
export const clampFov = (fov: number) => Math.min(CAMERA.maxFov, Math.max(CAMERA.minFov, fov))

export type Action = 'up' | 'down' | 'left' | 'right'
export type Keys = Record<Action, string>

// Arrow keys always work, these are the extra keys the player can change
export const DEFAULT_KEYS: Keys = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' }
export const RESERVED_KEYS = ['Escape', 'KeyP', 'KeyM']

export const CAMERA_TILT = Math.atan2(CAMERA.height, CAMERA.distance)

// The simulation always advances in equal steps, however fast frames arrive, so a
// run plays out the same on any machine. A slow frame catches up in at most maxSteps.
// The stage change wave: how fast it spreads in world units per second, and when it is over
export const TRANSITION = { speed: 22, duration: 3.4, edge: 4 }

// Distant ground and props fade into the sky color between these distances from the camera
export const FOG = { near: 40, far: 130 }

export const TIMESTEP = { dt: 1 / 120, maxSteps: 10 }

export const xpToNext = (level: number) =>
  Math.round(XP.base * XP.growth ** (level - 1))
