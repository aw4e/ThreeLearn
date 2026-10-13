export interface WeaponStats {
  damage: number
  cooldown: number
  count: number
  size: number
  speed: number
  duration: number
  pierce: number
  // Perks: how many times a shot bounces, how hard it steers, how wide it bursts, how many
  // times a blast repeats, how many waves a slash sends out, how many extra strikes land
  // around a target, and for how long a hit enemy is slowed
  bounce: number
  homing: number
  splash: number
  echo: number
  wave: number
  cluster: number
  slow: number
}

export type StatKey =
  | 'damage'
  | 'cooldown'
  | 'speed'
  | 'magnet'
  | 'maxHp'
  | 'xpGain'
  | 'area'
  | 'armor'
  | 'regen'
  | 'shield'

export type Behavior = 'projectile' | 'orbit' | 'aura' | 'pool' | 'strike' | 'melee' | 'chain' | 'plant'

interface BaseDef {
  name: string
  icon: string
  description: string
}

type CoreStats = Pick<WeaponStats, 'damage' | 'cooldown' | 'count' | 'size'>

// Each upgrade adds its values on top of base, so max level is upgrades.length + 1
// A note replaces the list of changes on the card, for upgrades that change how a weapon works
export type Upgrade = Partial<WeaponStats> & { note?: string }

export interface WeaponDef extends BaseDef {
  kind: 'weapon'
  behavior: Behavior
  base: WeaponStats
  upgrades: Upgrade[]
  // The item that, held together with a maxed weapon, awakens it for one more level
  evolve: string
}

// Every level adds perLevel to a player stat. Most stats are multipliers that start
// at 1, shield is flat points that start at 0.
export interface ItemDef extends BaseDef {
  kind: 'item'
  stat: StatKey
  perLevel: number
  maxLevel: number
}

export type UpgradeDef = WeaponDef | ItemDef

const ITEM_MAX_LEVEL = 5

const weapon = (
  def: Omit<WeaponDef, 'kind' | 'base'> & {
    base: CoreStats & Partial<WeaponStats>
  },
): WeaponDef => ({
  ...def,
  kind: 'weapon',
  base: { speed: 0, duration: 0, pierce: 0, bounce: 0, homing: 0, splash: 0, echo: 0, wave: 0, cluster: 0, slow: 0, ...def.base },
})

const item = (def: Omit<ItemDef, 'kind' | 'maxLevel'>): ItemDef => ({
  ...def,
  kind: 'item',
  maxLevel: ITEM_MAX_LEVEL,
})

export const UPGRADES: Record<string, UpgradeDef> = {
  // ---------------------------------------------------------------- wizard
  pulse: weapon({
    name: "Arcane Bolt",
    icon: 'icon-pulse',
    description: 'Fires a quick volley of bolts, one after another, at the nearest enemy.',
    behavior: 'projectile',
    evolve: 'wisdom',
    base: { damage: 1.5, cooldown: 0.7, count: 1, size: 0.2, speed: 14 },
    upgrades: [
      { count: 1 },
      { damage: 1 },
      { homing: 1, note: 'Bolts steer towards enemies' },
      { cooldown: -0.15 },
      { count: 1 },
      { splash: 1.4, note: 'Bolts burst on impact' },
      { damage: 1.5 },
    ],
  }),

  orb: weapon({
    name: "Rune Boulder",
    icon: 'icon-orb',
    description: 'Heaves a slow boulder at the toughest enemy in range. It shatters on impact and hurts the crowd around it.',
    behavior: 'projectile',
    evolve: 'area',
    base: { damage: 5, cooldown: 1.6, count: 1, size: 0.35, speed: 7, splash: 1.3 },
    upgrades: [
      { damage: 2 },
      { count: 1 },
      { splash: 1, note: 'A wider shatter' },
      { cooldown: -0.3 },
      { damage: 3 },
      { splash: 1, count: 1, note: 'Bigger shatter, one more boulder' },
      { damage: 3 },
    ],
  }),

  chain: weapon({
    name: "Chain Lightning",
    icon: 'icon-chain',
    description: 'Lightning leaps from enemy to enemy.',
    behavior: 'chain',
    evolve: 'haste',
    base: { damage: 4, cooldown: 1.4, count: 3, size: 6 },
    upgrades: [
      { damage: 2 },
      { count: 1 },
      { count: 2, note: 'Leaps two more times' },
      { cooldown: -0.25 },
      { damage: 2.5 },
      { echo: 1, note: 'Strikes again a moment later' },
      { damage: 3 },
    ],
  }),

  frost: weapon({
    name: "Frost Nova",
    icon: 'icon-frost',
    description: 'A ring of ice that hurts and slows everything around you.',
    behavior: 'aura',
    evolve: 'aegis',
    base: { damage: 2, cooldown: 3.5, count: 1, size: 3.2, slow: 2 },
    upgrades: [
      { damage: 1 },
      { size: 0.5 },
      { echo: 1, note: 'A second ring follows the first' },
      { cooldown: -0.5 },
      { damage: 1.5 },
      { slow: 1.5, size: 0.5, note: 'Enemies stay frozen longer' },
      { damage: 2 },
    ],
  }),

  pool: weapon({
    name: "Flame Pool",
    icon: 'icon-pool',
    description: 'Magic fire pools under enemies and burns them over time.',
    behavior: 'pool',
    evolve: 'haste',
    base: { damage: 1.5, cooldown: 2.5, count: 1, size: 1.8, duration: 3 },
    upgrades: [
      { count: 1 },
      { size: 0.4 },
      { cluster: 2, note: 'Sparks start small fires nearby' },
      { damage: 1 },
      { duration: 1.5 },
      { cluster: 2, note: 'Two more small fires' },
      { damage: 1.5 },
    ],
  }),

  meteor: weapon({
    name: "Meteor",
    icon: 'icon-meteor',
    description: 'Calls meteors down on random enemies after a short delay.',
    behavior: 'strike',
    evolve: 'might',
    base: { damage: 8, cooldown: 3, count: 1, size: 2.2 },
    upgrades: [
      { count: 1 },
      { damage: 4 },
      { cluster: 2, note: 'Fragments rain down beside each meteor' },
      { size: 0.5 },
      { cooldown: -0.5 },
      { cluster: 3, note: 'Three more fragments' },
      { damage: 5 },
    ],
  }),

  // ---------------------------------------------------------------- knight
  slash: weapon({
    name: "Sword Slash",
    icon: 'icon-slash',
    description: 'Cuts a wide arc through enemies close to you.',
    behavior: 'melee',
    evolve: 'might',
    base: { damage: 3, cooldown: 0.8, count: 1, size: 2 },
    upgrades: [
      { damage: 1.5 },
      { size: 0.4 },
      { wave: 1, note: 'Every slash sends a wave flying ahead' },
      { cooldown: -0.15 },
      { count: 1 },
      { wave: 2, note: 'Two more waves fan out' },
      { damage: 2.5 },
    ],
  }),

  bash: weapon({
    name: "Shield Bash",
    icon: 'icon-bash',
    description: 'Smashes the nearest enemies back and leaves them dazed, unable to move.',
    behavior: 'melee',
    evolve: 'armor',
    base: { damage: 5, cooldown: 2.4, count: 1, size: 1.6, slow: 1.2 },
    upgrades: [
      { damage: 2 },
      { size: 0.3 },
      { echo: 1, note: 'A second bash follows at once' },
      { cooldown: -0.4 },
      { damage: 3 },
      { count: 1, note: 'Bashes behind you as well' },
      { damage: 3 },
    ],
  }),

  blades: weapon({
    name: "Whirling Swords",
    icon: 'icon-blades',
    description: 'Swords orbit around you and cut anything close.',
    behavior: 'orbit',
    evolve: 'area',
    base: { damage: 1.5, cooldown: 0.4, count: 2, size: 0.45, speed: 3 },
    upgrades: [
      { count: 1 },
      { damage: 1 },
      { echo: 2, note: 'An outer ring of swords turns the other way' },
      { speed: 0.7 },
      { damage: 1.5 },
      { echo: 2, note: 'Two more swords in the outer ring' },
      { size: 0.15 },
    ],
  }),

  wave: weapon({
    name: "Earthsplitter",
    icon: 'icon-wave',
    description: 'Slams the sword into the ground and blasts everything around you.',
    behavior: 'aura',
    evolve: 'heart',
    base: { damage: 3, cooldown: 2, count: 1, size: 3 },
    upgrades: [
      { size: 0.5 },
      { damage: 1.5 },
      { echo: 1, note: 'The ground splits a second time' },
      { cooldown: -0.3 },
      { damage: 2 },
      { echo: 1, size: 0.5, note: 'And a third time, wider' },
      { damage: 2.5 },
    ],
  }),

  swordthrow: weapon({
    name: "Thrown Sword",
    icon: 'icon-throw',
    description: 'Hurls a spinning sword that cuts through enemies, then flies back to you and cuts them again.',
    behavior: 'projectile',
    evolve: 'boots',
    base: { damage: 4, cooldown: 1.3, count: 1, size: 0.35, speed: 15, pierce: 3 },
    upgrades: [
      { pierce: 2 },
      { damage: 1.5 },
      { bounce: 2, note: 'Bounces to other enemies' },
      { cooldown: -0.2 },
      { count: 1 },
      { bounce: 2, note: 'Two more bounces' },
      { damage: 2 },
    ],
  }),

  banner: weapon({
    name: "War Banner",
    icon: 'icon-banner',
    description: 'Plants a banner that burns enemies standing near it.',
    behavior: 'plant',
    evolve: 'aegis',
    base: { damage: 1.5, cooldown: 7, count: 1, size: 3.5, duration: 6 },
    upgrades: [
      { damage: 0.5 },
      { size: 0.8 },
      { slow: 1, note: 'Enemies near it are slowed' },
      { duration: 2 },
      { damage: 1 },
      { count: 1, note: 'Plants a second banner' },
      { damage: 1.5 },
    ],
  }),

  // ---------------------------------------------------------------- archer
  arrow: weapon({
    name: "Arrow Shot",
    icon: 'icon-arrow',
    description: 'Looses a fast arrow at the nearest enemy. The farther it flies, the harder it hits.',
    behavior: 'projectile',
    evolve: 'boots',
    base: { damage: 2.2, cooldown: 0.55, count: 1, size: 0.2, speed: 22, pierce: 0 },
    upgrades: [
      { count: 1 },
      { damage: 1 },
      { bounce: 1, note: 'Arrows ricochet to another enemy' },
      { cooldown: -0.1 },
      { pierce: 1 },
      { bounce: 1, note: 'One more ricochet' },
      { damage: 1.5 },
    ],
  }),

  ricochet: weapon({
    name: "Ricochet Arrow",
    icon: 'icon-ricochet',
    description: 'Aims at a random enemy in range, then bounces from enemy to enemy.',
    behavior: 'projectile',
    evolve: 'might',
    base: { damage: 2.5, cooldown: 1.5, count: 1, size: 0.2, speed: 20, bounce: 3 },
    upgrades: [
      { damage: 1 },
      { bounce: 1 },
      { splash: 1.2, note: 'Each hit bursts' },
      { cooldown: -0.25 },
      { bounce: 2 },
      { count: 1, note: 'Looses a second arrow' },
      { damage: 2 },
    ],
  }),

  barrage: weapon({
    name: "Arrow Barrage",
    icon: 'icon-barrage',
    description: 'A close range shotgun fan of arrows. Deadly up close, short lived at range.',
    behavior: 'projectile',
    evolve: 'haste',
    base: { damage: 2, cooldown: 1.6, count: 5, size: 0.18, speed: 18 },
    upgrades: [
      { count: 2 },
      { damage: 1 },
      { homing: 1, note: 'Arrows steer towards enemies' },
      { cooldown: -0.4 },
      { count: 2 },
      { splash: 1, note: 'Arrows burst on impact' },
      { damage: 1.5 },
    ],
  }),

  poison: weapon({
    name: "Poison Cloud",
    icon: 'icon-poison',
    description: 'A cloud of poison settles on the thickest crowd and hurts over time.',
    behavior: 'pool',
    evolve: 'herb',
    base: { damage: 1.2, cooldown: 2.8, count: 1, size: 2, duration: 4, slow: 1 },
    upgrades: [
      { count: 1 },
      { size: 0.4 },
      { cluster: 2, note: 'The cloud spreads in small puffs' },
      { damage: 1 },
      { duration: 1.5 },
      { cluster: 2, note: 'Two more puffs' },
      { damage: 1.5 },
    ],
  }),

  trap: weapon({
    name: "Spike Trap",
    icon: 'icon-trap',
    description: 'Lays spikes behind you that cut anyone who runs over them.',
    behavior: 'plant',
    evolve: 'magnet',
    base: { damage: 1.5, cooldown: 3, count: 1, size: 1.3, duration: 10 },
    upgrades: [
      { damage: 0.5 },
      { count: 1 },
      { slow: 1.5, note: 'Spiked enemies are slowed' },
      { size: 0.3 },
      { damage: 1 },
      { count: 2, note: 'Two more traps each time' },
      { damage: 1 },
    ],
  }),

  rain: weapon({
    name: "Arrow Rain",
    icon: 'icon-rain',
    description: 'Arrows fall on random enemies after a short delay.',
    behavior: 'strike',
    evolve: 'wisdom',
    base: { damage: 4, cooldown: 2.4, count: 3, size: 1.3 },
    upgrades: [
      { count: 2 },
      { damage: 2 },
      { cluster: 2, note: 'Extra arrows land around each target' },
      { size: 0.3 },
      { cooldown: -0.4 },
      { cluster: 3, note: 'Three more arrows around each target' },
      { damage: 3 },
    ],
  }),

  might: item({
    name: "Warrior's Crest",
    icon: 'icon-might',
    description: 'Increases all damage.',
    stat: 'damage',
    perLevel: 0.15,
  }),

  haste: item({
    name: "Hourglass",
    icon: 'icon-haste',
    description: 'Weapons fire more often.',
    stat: 'cooldown',
    perLevel: -0.1,
  }),

  area: item({
    name: "Wide Lens",
    icon: 'icon-area',
    description: 'Bigger weapon area, blades reach further.',
    stat: 'area',
    perLevel: 0.2,
  }),

  boots: item({
    name: "Swift Boots",
    icon: 'icon-boots',
    description: 'Move faster.',
    stat: 'speed',
    perLevel: 0.1,
  }),

  magnet: item({
    name: "Loadstone",
    icon: 'icon-magnet',
    description: 'Pulls gems from further away.',
    stat: 'magnet',
    perLevel: 0.3,
  }),

  heart: item({
    name: "Heart of Oak",
    icon: 'icon-heart',
    description: 'More max HP, healed on pickup.',
    stat: 'maxHp',
    perLevel: 0.2,
  }),

  armor: item({
    name: "Iron Plate",
    icon: 'icon-armor',
    description: 'Take less damage.',
    stat: 'armor',
    perLevel: -0.08,
  }),

  herb: item({
    name: "Healing Herb",
    icon: 'icon-herb',
    description: 'Recover HP faster.',
    stat: 'regen',
    perLevel: 0.6,
  }),

  aegis: item({
    name: "Aegis",
    icon: 'icon-aegis',
    description: 'A blue shield soaks damage first and recharges when you stay unhit.',
    stat: 'shield',
    perLevel: 20,
  }),

  wisdom: item({
    name: "Old Tome",
    icon: 'icon-wisdom',
    description: 'Gain more XP from gems.',
    stat: 'xpGain',
    perLevel: 0.15,
  }),
}
