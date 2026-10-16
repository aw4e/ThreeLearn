import type { AttackDef, EnemyBase, EnemyDef } from '../types'

const boss = (def: EnemyBase): EnemyBase => ({ ...def, chest: true, boss: true })

const BASE: Record<string, EnemyBase> = {
  grunt: { color: '#ff4d6d', radius: 0.5, hp: 3, speed: 2.5, damage: 15, xp: 1 },
  runner: {
    color: '#ffa94d',
    radius: 0.4,
    hp: 2,
    speed: 4,
    damage: 10,
    xp: 1,
    sides: 3,
  },
  swarmer: {
    color: '#ff8fb3',
    radius: 0.3,
    hp: 1,
    speed: 3.2,
    damage: 6,
    xp: 1,
  },
  bat: {
    color: '#4dffd2',
    radius: 0.35,
    hp: 2,
    speed: 7,
    damage: 12,
    xp: 1,
    behavior: 'march',
    sides: 3,
  },
  bull: {
    color: '#ff7a2d',
    radius: 0.75,
    hp: 18,
    speed: 1.6,
    damage: 28,
    xp: 4,
    behavior: 'charge',
    sides: 4,
  },
  brute: {
    color: '#b04dff',
    radius: 0.8,
    hp: 12,
    speed: 1.8,
    damage: 25,
    xp: 3,
    sides: 6,
  },
  elite: {
    color: '#ffe14d',
    radius: 1,
    hp: 40,
    speed: 2.2,
    damage: 30,
    xp: 8,
    chest: true,
    sides: 8,
  },

  wolf: {
    color: '#a89a8a',
    radius: 0.55,
    hp: 4,
    speed: 3,
    damage: 13,
    xp: 1,
    behavior: 'charge',
  },
  frostwolf: {
    color: '#cfe4f4',
    radius: 0.6,
    hp: 7,
    speed: 3.3,
    damage: 17,
    xp: 2,
    behavior: 'charge',
  },
  gargoyle: {
    color: '#8a8a94',
    radius: 0.7,
    hp: 14,
    speed: 2.4,
    damage: 22,
    xp: 3,
    behavior: 'charge',
  },
  ghoul: { color: '#9aaa88', radius: 0.5, hp: 5, speed: 3.6, damage: 14, xp: 1 },
  wraith: {
    color: '#7a9aff',
    radius: 0.6,
    hp: 10,
    speed: 2.8,
    damage: 18,
    xp: 3,
  },
  imp: { color: '#e04a2a', radius: 0.4, hp: 4, speed: 4.4, damage: 12, xp: 1 },
  slime: { color: '#5ad26a', radius: 0.75, hp: 26, speed: 1.6, damage: 20, xp: 4 },
  frog: {
    color: '#4f9a3a',
    radius: 0.55,
    hp: 8,
    speed: 2.4,
    damage: 16,
    xp: 2,
    behavior: 'charge',
  },
  wisp: { color: '#7ae8c0', radius: 0.4, hp: 4, speed: 4.2, damage: 11, xp: 1 },
  cultist: {
    color: '#7a1a2a',
    radius: 0.55,
    hp: 16,
    speed: 2.7,
    damage: 26,
    xp: 3,
  },
  whelp: {
    color: '#d8662a',
    radius: 0.8,
    hp: 22,
    speed: 3,
    damage: 28,
    xp: 4,
    behavior: 'charge',
  },

  'boss-ogre': boss({
    color: '#ff2d2d',
    radius: 2,
    hp: 400,
    speed: 2,
    damage: 40,
    xp: 50,
  }),
  'boss-lich': boss({
    color: '#4cc8ff',
    radius: 1.9,
    hp: 420,
    speed: 2.2,
    damage: 40,
    xp: 50,
  }),
  'boss-demon': boss({
    color: '#ff3a1e',
    radius: 2.2,
    hp: 500,
    speed: 2,
    damage: 45,
    xp: 50,
  }),
  'boss-yeti': boss({
    color: '#8fd8ff',
    radius: 2.1,
    hp: 560,
    speed: 2.1,
    damage: 48,
    xp: 60,
  }),
  'boss-golem': boss({
    color: '#ff6a1a',
    radius: 2.2,
    hp: 640,
    speed: 1.9,
    damage: 52,
    xp: 60,
  }),
  'boss-troll': boss({
    color: '#7aa64a',
    radius: 2.2,
    hp: 720,
    speed: 2.3,
    damage: 55,
    xp: 60,
  }),
  'boss-dragon': boss({
    color: '#ff3a3a',
    radius: 2.9,
    hp: 900,
    speed: 2.2,
    damage: 60,
    xp: 80,
  }),
}

const FIRE = '#ff6a3a'
const FROST = '#9fe8ff'
const ARCANE = '#c060ff'
const ROCK = '#c8a060'

const ATTACKS: Record<string, AttackDef[]> = {
  imp: [{ kind: 'shot', every: 2.4, range: 9, damage: 7, speed: 8, size: 0.28, color: FIRE }],
  wisp: [{ kind: 'shot', every: 2.2, range: 9, damage: 7, speed: 7, size: 0.3, color: '#7ae8c0' }],
  wraith: [
    { kind: 'shot', every: 2.8, range: 10, damage: 10, speed: 6, size: 0.38, color: ARCANE },
  ],
  cultist: [
    {
      kind: 'fan',
      every: 3.4,
      range: 11,
      damage: 9,
      count: 3,
      speed: 7,
      size: 0.32,
      color: '#ff3a5a',
    },
  ],
  whelp: [{ kind: 'shot', every: 3, range: 9, damage: 12, speed: 8, size: 0.45, color: FIRE }],
  brute: [{ kind: 'slam', every: 5.5, range: 3, damage: 16, size: 2.4 }],
  elite: [{ kind: 'slam', every: 6, range: 3, damage: 14, size: 2.2 }],
  slime: [{ kind: 'slam', every: 6, range: 3, damage: 12, size: 2 }],
  gargoyle: [{ kind: 'slam', every: 5, range: 3, damage: 14, size: 2 }],
  'boss-ogre': [
    { kind: 'slam', every: 5, range: 7, damage: 26, size: 3.6 },
    { kind: 'rain', every: 9, range: 14, damage: 20, count: 3, size: 1.6 },
  ],
  'boss-lich': [
    { kind: 'fan', every: 3.2, range: 15, damage: 14, count: 5, speed: 7, size: 0.4, color: FROST },
    { kind: 'rain', every: 7, range: 15, damage: 22, count: 4, size: 1.7 },
    {
      kind: 'ring',
      every: 9,
      range: 15,
      damage: 12,
      count: 14,
      speed: 5,
      size: 0.35,
      color: FROST,
    },
  ],
  'boss-demon': [
    { kind: 'slam', every: 4.5, range: 8, damage: 30, size: 4 },
    { kind: 'fan', every: 2.8, range: 14, damage: 14, count: 3, speed: 8, size: 0.4, color: FIRE },
    { kind: 'ring', every: 8, range: 14, damage: 12, count: 16, speed: 5, size: 0.35, color: FIRE },
  ],
  'boss-yeti': [
    { kind: 'slam', every: 4.5, range: 8, damage: 30, size: 4.2 },
    { kind: 'fan', every: 3, range: 14, damage: 15, count: 3, speed: 8, size: 0.5, color: FROST },
  ],
  'boss-golem': [
    { kind: 'rain', every: 6, range: 15, damage: 24, count: 5, size: 1.6 },
    { kind: 'slam', every: 5, range: 8, damage: 32, size: 4 },
    { kind: 'shot', every: 2.4, range: 14, damage: 16, speed: 7, size: 0.5, color: FIRE },
  ],
  'boss-troll': [
    { kind: 'slam', every: 4, range: 8, damage: 32, size: 3.8 },
    { kind: 'fan', every: 3.2, range: 14, damage: 16, count: 5, speed: 7, size: 0.45, color: ROCK },
  ],
  'boss-dragon': [
    { kind: 'fan', every: 2.6, range: 16, damage: 16, count: 7, speed: 8, size: 0.45, color: FIRE },
    { kind: 'rain', every: 6, range: 16, damage: 26, count: 6, size: 1.7 },
    {
      kind: 'ring',
      every: 8,
      range: 16,
      damage: 14,
      count: 20,
      speed: 5.5,
      size: 0.38,
      color: FIRE,
    },
    { kind: 'slam', every: 7, range: 9, damage: 34, size: 4.4 },
  ],
}

const KEEP: Record<string, number> = { imp: 5, wisp: 5, wraith: 6, cultist: 7 }

export const ENEMIES: Record<string, EnemyDef> = Object.fromEntries(
  Object.entries(BASE).map(([id, base]) => [
    id,
    { ...base, sprite: id, attacks: ATTACKS[id], keep: KEEP[id] },
  ]),
)

export function enemyName(def: EnemyDef) {
  const id = Object.keys(ENEMIES).find(
    (key) =>
      ENEMIES[key] === def ||
      (ENEMIES[key].sprite === def.sprite &&
        ENEMIES[key].color === def.color &&
        ENEMIES[key].radius === def.radius),
  )
  return (id ?? 'enemy')
    .split('-')
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ')
}
