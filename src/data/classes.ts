import type { ClassDef } from '../types'

export const CLASSES: Record<string, ClassDef> = {
  knight: {
    name: 'Knight',
    icon: 'icon-slash',
    description:
      'Fights up close with his sword: sweeping slashes, whirling blades and thrown steel.',
    model: 'knight',
    start: 'slash',
    weapons: ['slash', 'bash', 'blades', 'wave', 'swordthrow', 'banner'],
    traits: { maxHp: 0.3, armor: -0.1 },
    traitText: '+30% HP, takes 10% less damage',
  },
  wizard: {
    name: 'Wizard',
    icon: 'icon-pulse',
    description:
      'Fights from afar with spells: bolts, boulders, pools of fire and falling meteors.',
    model: 'wizard',
    start: 'pulse',
    weapons: ['pulse', 'orb', 'chain', 'frost', 'pool', 'meteor'],
    traits: { area: 0.2, damage: 0.1, maxHp: -0.15 },
    traitText: '+20% area, +10% damage, -15% HP',
  },
  archer: {
    name: 'Archer',
    icon: 'icon-arrow',
    description: 'Picks enemies off with arrows, barrages, poison clouds and rains of arrows.',
    model: 'archer',
    start: 'arrow',
    weapons: ['arrow', 'ricochet', 'barrage', 'poison', 'trap', 'rain'],
    traits: { speed: 0.15, cooldown: -0.1 },
    traitText: '+15% speed, weapons 10% faster',
  },
}

export const DEFAULT_CLASS = 'knight'
