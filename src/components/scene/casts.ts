import type { CastSpec } from '../../types'

export const CASTS: Record<string, CastSpec> = {
  pulse: { duration: 0.35, face: true, arms: 1, lunge: -0.15 },
  orb: { duration: 0.5, face: true, arms: 1, lunge: 0.2, squash: 0.15 },
  slash: { duration: 0.4, face: true, arms: 0, lunge: 0.5 },
  bash: { duration: 0.45, face: true, arms: 0, lunge: 0.7, squash: 0.1 },
  chain: { duration: 0.4, face: true, arms: 1, lunge: -0.1 },
  frost: { duration: 0.55, face: false, arms: 1, hop: 0.5, squash: 0.2 },
  banner: { duration: 0.55, face: false, arms: 0, hop: 0.3, squash: 0.25 },
  trap: { duration: 0.4, face: false, arms: 0, hop: 0.15 },
  ricochet: { duration: 0.35, face: true, arms: 1, lunge: -0.1 },
  swordthrow: { duration: 0.4, face: true, arms: 0, lunge: 0.3 },
  arrow: { duration: 0.3, face: true, arms: 1, lunge: -0.1 },
  barrage: { duration: 0.45, face: true, arms: 1, hop: 0.15 },
  poison: { duration: 0.5, face: true, arms: 2, hop: 0.3, squash: 0.1 },
  rain: { duration: 0.6, face: true, arms: 2, hop: 0.4, squash: 0.12 },
  wave: { duration: 0.55, face: false, arms: 2, hop: 0.6, squash: 0.3 },
  pool: { duration: 0.5, face: true, arms: 1, hop: 0.3, squash: 0.1 },
  meteor: { duration: 0.7, face: true, arms: 1, hop: 0.5, squash: 0.15 },
  attack: { duration: 0.85, face: true, arms: 0, lunge: 0.45 },
}

export const ATTACK_PITCH: Record<string, number> = {
  bull: 0.7,
  bat: 0.6,
  swarmer: 0.5,
  'boss-lich': -0.35,
  wolf: 0.6,
  frostwolf: 0.6,
  slime: 0.5,
  frog: 0.6,
  wisp: 0.4,
  wraith: -0.3,
  whelp: 0.5,
  'boss-dragon': 0.4,
}
