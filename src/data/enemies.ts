// chase - walk at the player
// march - fly straight along the formation heading and ignore the player
// charge - walk, then dash in a locked direction
export type Behavior = 'chase' | 'march' | 'charge'

export interface EnemyDef {
  color: string
  radius: number
  hp: number
  speed: number
  damage: number
  xp: number
  chest?: boolean
  boss?: boolean
  behavior?: Behavior
  // Corner count of the drawn shape, so types differ by outline and not only by color
  sides?: number
  // File name in public/sprites, without extension. Without one the shape is drawn.
  sprite?: string
  // Ranged or area attacks, and how close a shooter lets the player come before it stops walking
  attacks?: AttackDef[]
  keep?: number
}

export const ENEMIES: Record<string, EnemyDef> = {
  grunt: { color: '#ff4d6d', radius: 0.5, hp: 3, speed: 2.5, damage: 15, xp: 1, sprite: 'grunt' },
  runner: {
    color: '#ffa94d',
    radius: 0.4,
    hp: 2,
    speed: 4,
    damage: 10,
    xp: 1,
    sides: 3,
    sprite: 'runner',
  },
  swarmer: {
    color: '#ff8fb3',
    radius: 0.3,
    hp: 1,
    speed: 3.2,
    damage: 6,
    xp: 1,
    sprite: 'swarmer',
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
    sprite: 'bat',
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
    sprite: 'bull',
  },
  brute: {
    color: '#b04dff',
    radius: 0.8,
    hp: 12,
    speed: 1.8,
    damage: 25,
    xp: 3,
    sides: 6,
    sprite: 'brute',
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
    sprite: 'elite',
  },
  // Creatures of the wild and of each stage
  wolf: { color: '#a89a8a', radius: 0.55, hp: 4, speed: 3, damage: 13, xp: 1, behavior: 'charge', sprite: 'wolf' },
  frostwolf: { color: '#cfe4f4', radius: 0.6, hp: 7, speed: 3.3, damage: 17, xp: 2, behavior: 'charge', sprite: 'frostwolf' },
  gargoyle: { color: '#8a8a94', radius: 0.7, hp: 14, speed: 2.4, damage: 22, xp: 3, behavior: 'charge', sprite: 'gargoyle' },
  ghoul: { color: '#9aaa88', radius: 0.5, hp: 5, speed: 3.6, damage: 14, xp: 1, sprite: 'ghoul' },
  wraith: { color: '#7a9aff', radius: 0.6, hp: 10, speed: 2.8, damage: 18, xp: 3, sprite: 'wraith' },
  imp: { color: '#e04a2a', radius: 0.4, hp: 4, speed: 4.4, damage: 12, xp: 1, sprite: 'imp' },
  slime: { color: '#5ad26a', radius: 0.75, hp: 26, speed: 1.6, damage: 20, xp: 4, sprite: 'slime' },
  frog: { color: '#4f9a3a', radius: 0.55, hp: 8, speed: 2.4, damage: 16, xp: 2, behavior: 'charge', sprite: 'frog' },
  wisp: { color: '#7ae8c0', radius: 0.4, hp: 4, speed: 4.2, damage: 11, xp: 1, sprite: 'wisp' },
  cultist: { color: '#7a1a2a', radius: 0.55, hp: 16, speed: 2.7, damage: 26, xp: 3, sprite: 'cultist' },
  whelp: { color: '#d8662a', radius: 0.8, hp: 22, speed: 3, damage: 28, xp: 4, behavior: 'charge', sprite: 'whelp' },
  // One boss per stage
  'boss-ogre': {
    color: '#ff2d2d',
    radius: 2,
    hp: 400,
    speed: 2,
    damage: 40,
    xp: 50,
    chest: true,
    boss: true,
    sprite: 'boss-ogre',
  },
  'boss-lich': {
    color: '#4cc8ff',
    radius: 1.9,
    hp: 420,
    speed: 2.2,
    damage: 40,
    xp: 50,
    chest: true,
    boss: true,
    sprite: 'boss-lich',
  },
  'boss-demon': {
    color: '#ff3a1e',
    radius: 2.2,
    hp: 500,
    speed: 2,
    damage: 45,
    xp: 50,
    chest: true,
    boss: true,
    sprite: 'boss-demon',
  },
  'boss-yeti': {
    color: '#8fd8ff',
    radius: 2.1,
    hp: 560,
    speed: 2.1,
    damage: 48,
    xp: 60,
    chest: true,
    boss: true,
    sprite: 'boss-yeti',
  },
  'boss-golem': {
    color: '#ff6a1a',
    radius: 2.2,
    hp: 640,
    speed: 1.9,
    damage: 52,
    xp: 60,
    chest: true,
    boss: true,
    sprite: 'boss-golem',
  },
  'boss-troll': {
    color: '#7aa64a',
    radius: 2.2,
    hp: 720,
    speed: 2.3,
    damage: 55,
    xp: 60,
    chest: true,
    boss: true,
    sprite: 'boss-troll',
  },
  'boss-dragon': {
    color: '#ff3a3a',
    radius: 2.9,
    hp: 900,
    speed: 2.2,
    damage: 60,
    xp: 80,
    chest: true,
    boss: true,
    sprite: 'boss-dragon',
  },
}

// How an enemy hurts the player from a distance, besides touching it:
// shot - one projectile at the player
// fan  - count projectiles spread over a short arc at the player
// ring - count projectiles flying out all around
// slam - a marked circle around the enemy that hits after a short wait
// rain - count marked circles on and around the player that hit one after another
export type AttackKind = 'shot' | 'fan' | 'ring' | 'slam' | 'rain'

export interface AttackDef {
  kind: AttackKind
  // Seconds between uses, and how close the player must be for it to be used
  every: number
  range: number
  damage: number
  count?: number
  // Projectile speed, projectile size, or the radius of a marked circle
  speed?: number
  size?: number
  color?: string
}

const FIRE = '#ff6a3a'
const FROST = '#9fe8ff'
const ARCANE = '#c060ff'
const ROCK = '#c8a060'

const ATTACKS: Record<string, AttackDef[]> = {
  imp: [{ kind: 'shot', every: 2.4, range: 9, damage: 7, speed: 8, size: 0.28, color: FIRE }],
  wisp: [{ kind: 'shot', every: 2.2, range: 9, damage: 7, speed: 7, size: 0.3, color: '#7ae8c0' }],
  wraith: [{ kind: 'shot', every: 2.8, range: 10, damage: 10, speed: 6, size: 0.38, color: ARCANE }],
  cultist: [{ kind: 'fan', every: 3.4, range: 11, damage: 9, count: 3, speed: 7, size: 0.32, color: '#ff3a5a' }],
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
    { kind: 'ring', every: 9, range: 15, damage: 12, count: 14, speed: 5, size: 0.35, color: FROST },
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
    { kind: 'ring', every: 8, range: 16, damage: 14, count: 20, speed: 5.5, size: 0.38, color: FIRE },
    { kind: 'slam', every: 7, range: 9, damage: 34, size: 4.4 },
  ],
}

// Shooters stop and keep their distance instead of walking into the player
const KEEP: Record<string, number> = { imp: 5, wisp: 5, wraith: 6, cultist: 7 }

for (const [id, attacks] of Object.entries(ATTACKS)) ENEMIES[id].attacks = attacks
for (const [id, keep] of Object.entries(KEEP)) ENEMIES[id].keep = keep

// Display name of an enemy type, like Boss Ogre, found from its definition
export function enemyName(def: EnemyDef) {
  const id = Object.keys(ENEMIES).find((key) => ENEMIES[key] === def || (ENEMIES[key].sprite === def.sprite && ENEMIES[key].color === def.color && ENEMIES[key].radius === def.radius))
  return (id ?? 'enemy').split('-').map((word) => word[0].toUpperCase() + word.slice(1)).join(' ')
}
