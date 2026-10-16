import { UPGRADES } from '../data/upgrades'
import { CLASSES, DEFAULT_CLASS } from '../data/classes'
import { CRATE, MYSTERY_CHANCE, PLAYER, SLOTS } from '../config/game'
import { random } from '../lib/rng'
import { shuffle } from '../lib/math'
import type {
  Card,
  DefOf,
  Levels,
  SlotInfo,
  StatKey,
  UpgradeDef,
  WeaponDef,
  WeaponStats,
} from '../types'

const LABEL: Record<string, string> = {
  damage: 'Damage',
  cooldown: 'Cooldown',
  count: 'Count',
  size: 'Size',
  speed: 'Speed',
  magnet: 'Pickup range',
  maxHp: 'Max HP',
  xpGain: 'XP gain',
  duration: 'Duration',
  pierce: 'Pierce',
  area: 'Area',
  armor: 'Damage taken',
  regen: 'Regen',
  shield: 'Shield',
  bounce: 'Bounces',
  homing: 'Homing',
  splash: 'Blast',
  echo: 'Repeats',
  wave: 'Waves',
  cluster: 'Extra strikes',
  slow: 'Slow (s)',
}

const maxLevel = (def: UpgradeDef) =>
  def.kind === 'weapon' ? def.upgrades.length + 2 : def.maxLevel

export const isAwakened = (def: WeaponDef, level: number) => level > def.upgrades.length + 1

export function owned<K extends UpgradeDef['kind']>(levels: Levels, kind: K) {
  return Object.entries(levels)
    .map(([id, level]) => ({ id, level, def: UPGRADES[id] }))
    .filter(
      (entry): entry is { id: string; level: number; def: DefOf<K> } => entry.def.kind === kind,
    )
}

export function weaponStats(def: WeaponDef, level: number): WeaponStats {
  const stats = { ...def.base }
  for (const upgrade of def.upgrades.slice(0, level - 1)) {
    for (const key of Object.keys(stats) as (keyof WeaponStats)[]) {
      stats[key] += upgrade[key] ?? 0
    }
  }

  if (isAwakened(def, level)) {
    stats.damage *= 1.6
    stats.size *= 1.25
    stats.cooldown *= 0.85
    stats.count += 1
  }
  return stats
}

let hero = DEFAULT_CLASS
export const setHero = (classId: string) => {
  hero = classId
}

const BASE_PLAYER_STATS: Record<StatKey, number> = {
  damage: 1,
  cooldown: 1,
  speed: 1,
  magnet: 1,
  maxHp: 1,
  xpGain: 1,
  area: 1,
  armor: 1,
  regen: 1,
  shield: 0,
}

export function playerStats(levels: Levels) {
  const stats = { ...BASE_PLAYER_STATS }
  for (const [stat, value] of Object.entries(CLASSES[hero].traits)) {
    stats[stat as StatKey] += value
  }
  for (const { def, level } of owned(levels, 'item')) {
    stats[def.stat] += def.perLevel * level
  }
  return stats
}

export const maxHpOf = (levels: Levels) => PLAYER.maxHp * playerStats(levels).maxHp

export const maxShieldOf = (levels: Levels) => playerStats(levels).shield

function formatChange(key: string, value: number, asPercent: boolean) {
  const sign = value > 0 ? '+' : ''
  const amount = asPercent ? `${Math.round(value * 100)}%` : Number(value.toFixed(2))
  return `${sign}${amount} ${LABEL[key]}`
}

function describe(def: UpgradeDef, level: number) {
  if (level === 1) {
    return def.description
  }
  if (def.kind === 'weapon' && isAwakened(def, level)) {
    return `Awakened: +60% damage, +25% reach, 15% faster, one more. Needs ${UPGRADES[def.evolve].name}.`
  }

  const upgrade = def.kind === 'weapon' ? def.upgrades[level - 2] : undefined
  if (upgrade?.note) {
    return upgrade.note
  }

  const changes =
    def.kind === 'weapon' ? (upgrade as Record<string, number>) : { [def.stat]: def.perLevel }

  return Object.entries(changes)
    .map(([key, value]) => formatChange(key, value, def.kind === 'item' && def.stat !== 'shield'))
    .join(', ')
}

const NUMBERS: [keyof WeaponStats, string, (v: number) => string][] = [
  ['damage', 'Damage', (v) => v.toFixed(1)],
  ['cooldown', 'Every', (v) => `${v.toFixed(2)}s`],
  ['count', 'Count', (v) => String(v)],
  ['pierce', 'Pierce', (v) => String(v)],
  ['bounce', 'Bounces', (v) => String(v)],
  ['duration', 'Lasts', (v) => `${v.toFixed(1)}s`],
  ['slow', 'Slow', (v) => `${v.toFixed(1)}s`],
]

export function slotInfo(def: UpgradeDef, level: number, levels: Levels): SlotInfo {
  if (def.kind === 'item') {
    const total = def.perLevel * level
    const shown = def.stat === 'shield' ? `+${Math.round(total)}` : `+${Math.round(total * 100)}%`
    return {
      name: def.name,
      level: `Lv ${level}/${def.maxLevel}`,
      description: def.description,
      lines: [`${LABEL[def.stat]} ${shown}`],
      perks: [],
      next: level < def.maxLevel ? describe(def, level + 1) : undefined,
    }
  }

  const bonus = playerStats(levels)
  const stats = weaponStats(def, level)
  const lines = NUMBERS.filter(([key]) => stats[key] > 0 || key === 'damage').map(
    ([key, label, show]) => {
      const value = key === 'damage' || key === 'cooldown' ? stats[key] * bonus[key] : stats[key]
      return `${label} ${show(value)}`
    },
  )
  const perks = def.upgrades.slice(0, level - 1).flatMap((u) => (u.note ? [u.note] : []))
  const top = maxLevel(def)
  return {
    name: def.name,
    level: isAwakened(def, level) ? 'Awakened' : `Lv ${level}/${top}`,
    description: def.description,
    lines,
    perks,
    next: level < top ? describe(def, level + 1) : undefined,
  }
}

function changesOf(def: UpgradeDef, level: number, levels: Levels) {
  if (level < 2) {
    return []
  }
  const before = slotInfo(def, level - 1, levels).lines
  const after = slotInfo(def, level, levels).lines
  const split = (line: string) => [
    line.slice(0, line.lastIndexOf(' ')),
    line.slice(line.lastIndexOf(' ') + 1),
  ]
  const old = new Map(before.map(split).map(([name, value]) => [name, value]))
  return after
    .map(split)
    .filter(([name, value]) => old.has(name) && old.get(name) !== value)
    .map(([name, value]) => `${name} ${old.get(name)} → ${value}`)
}

function synergyOf(id: string, def: UpgradeDef, levels: Levels) {
  if (def.kind === 'weapon') {
    const partner = UPGRADES[def.evolve]
    return `Awakens with ${partner.name}${levels[def.evolve] ? ' ✓' : ''}`
  }
  const wakes = owned(levels, 'weapon').filter((w) => w.def.evolve === id)
  return wakes.length ? `Awakens ${wakes.map((w) => w.def.name).join(', ')}` : undefined
}

function canOffer(id: string, def: UpgradeDef, levels: Levels, classId: string) {
  if (def.kind === 'weapon' && !CLASSES[classId].weapons.includes(id)) {
    return false
  }
  const level = levels[id] ?? 0

  if (def.kind === 'weapon' && level === def.upgrades.length + 1 && !levels[def.evolve]) {
    return false
  }
  const hasSlot = owned(levels, def.kind).length < SLOTS[def.kind]
  return level < maxLevel(def) && (level > 0 || hasSlot)
}

export const HEAL_CARD: Card = {
  id: 'heal',
  kind: 'heal',
  name: 'Healing Draught',
  icon: 'icon-heal',
  level: 0,
  description: `Restore ${CRATE.healAmount * 100}% of max HP`,
}

export const RANDOM_CARD: Card = {
  id: 'random',
  kind: 'random',
  name: 'Mystery',
  icon: 'icon-random',
  level: 0,
  description: 'Upgrade one random skill',
}

export function withMystery(cards: Card[]) {
  if (cards.length < 2 || random() >= MYSTERY_CHANCE) {
    return cards
  }
  return [...cards.slice(0, -1), RANDOM_CARD]
}

export function rollCards(levels: Levels, count: number, classId: string): Card[] {
  const pool = Object.entries(UPGRADES).filter(([id, def]) => canOffer(id, def, levels, classId))

  return shuffle(pool)
    .slice(0, count)
    .map(([id, def]) => {
      const level = (levels[id] ?? 0) + 1
      return {
        id,
        kind: def.kind,
        name: def.kind === 'weapon' && isAwakened(def, level) ? `Awakened ${def.name}` : def.name,
        icon: def.icon,
        level,
        description: describe(def, level),
        changes: changesOf(def, level, levels),
        synergy: synergyOf(id, def, levels),
      }
    })
}
