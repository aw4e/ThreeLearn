import { ENEMIES } from '../../data/enemies'
import { STAGES } from '../../data/stages'
import { COLORS } from '../../config/game'
import type { Bullet, BulletModelSpec, ZoneSpriteSpec } from '../../types'
import { blastLook, markLook, poolLook, slashLook, steadyLook, waveLook } from './effects'

export const MAX_TERRAIN = 400
export const ENEMY_SIDES = [24, 3, 4, 6, 8]
export const SPRITE_ENEMIES = [
  ...new Set(Object.values(ENEMIES).flatMap((def) => def.sprite ?? [])),
]

export const ZONE_SPRITES: ZoneSpriteSpec[] = [
  { key: 'wave', name: 'fx-wave', color: COLORS.pulse, look: waveLook, flat: true, glow: true },
  { key: 'pool', name: 'fx-oil', color: COLORS.pool, look: poolLook, flat: true },
  { key: 'mark', name: 'fx-strike', color: COLORS.strike, look: markLook, flat: true, glow: true },
  { key: 'blast', name: 'fx-wave', color: COLORS.strike, look: blastLook, flat: true, glow: true },
  { key: 'slash', name: 'fx-slash', color: COLORS.slash, look: slashLook, flat: true, glow: true },
  { key: 'bash', name: 'fx-wave', color: COLORS.bash, look: blastLook, flat: true, glow: true },
  { key: 'frost', name: 'fx-wave', color: COLORS.frost, look: waveLook, flat: true, glow: true },
  {
    key: 'bannerring',
    name: 'fx-wave',
    color: COLORS.banner,
    look: steadyLook,
    flat: true,
    glow: true,
  },
  { key: 'trap', name: 'fx-trap', color: COLORS.trap, look: steadyLook, flat: true },
  { key: 'poison', name: 'fx-poison', color: COLORS.poison, look: poolLook, flat: true },
  {
    key: 'rainmark',
    name: 'fx-strike',
    color: COLORS.rain,
    look: markLook,
    flat: true,
    glow: true,
  },
  {
    key: 'rainblast',
    name: 'fx-wave',
    color: COLORS.rain,
    look: blastLook,
    flat: true,
    glow: true,
  },
]

export const BULLET_MODELS: BulletModelSpec[] = [
  { kind: 'pulse', model: 'fx-pulse', size: 3, fly: {} },
  {
    kind: 'orb',
    model: 'fx-orb',
    size: 1.0,
    fly: {
      height: 0.45,
      roll: 9,
      look: (b: Bullet) => ({ lift: Math.abs(Math.sin(b.life * 8)) * 0.4 }),
    },
  },
  { kind: 'arrow', model: 'fx-arrow', size: 3.2, fly: {} },
  { kind: 'ricochet', model: 'fx-arrow', size: 3.2, fly: {} },
  { kind: 'barrage', model: 'fx-arrow', size: 3, fly: {} },
  { kind: 'swordthrow', model: 'fx-sword', size: 2.4, fly: { pitch: Math.PI / 2, spin: 14 } },
]

export const HAND_HEIGHT = 0.85

export const GEM_SPRITES: [string, string | undefined][] = [
  ['gem-1', undefined],
  ['gem-3', '#b04dff'],
  ['gem-8', '#ffd24d'],
  ['gem-50', '#ff4d4d'],
]
export const ALL_PROPS = [...new Set(STAGES.flatMap((stage) => stage.props))]
export const MAX_BULLETS = 300
export const MAX_GEMS = 1000
export const MAX_EFFECTS = 60
export const SCATTER_FLY = { height: 0, grounded: true, scatter: true }
