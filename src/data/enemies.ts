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
