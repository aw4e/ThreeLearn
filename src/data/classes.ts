// A hero: which model it plays, the weapon it starts with and every weapon it can ever be offered.
// Items are shared by all heroes.
export interface ClassDef {
  name: string
  icon: string
  description: string
  model: string
  start: string
  weapons: string[]
}

export const CLASSES: Record<string, ClassDef> = {
  knight: {
    name: 'Knight',
    icon: 'icon-slash',
    description: 'Fights up close with his sword: sweeping slashes, whirling blades and thrown steel.',
    model: 'knight',
    start: 'slash',
    weapons: ['slash', 'bash', 'blades', 'wave', 'swordthrow', 'banner'],
  },
  wizard: {
    name: 'Wizard',
    icon: 'icon-pulse',
    description: 'Fights from afar with spells: bolts, boulders, pools of fire and falling meteors.',
    model: 'wizard',
    start: 'pulse',
    weapons: ['pulse', 'orb', 'chain', 'frost', 'pool', 'meteor'],
  },
  archer: {
    name: 'Archer',
    icon: 'icon-arrow',
    description: 'Picks enemies off with arrows, barrages, poison clouds and rains of arrows.',
    model: 'archer',
    start: 'arrow',
    weapons: ['arrow', 'ricochet', 'barrage', 'poison', 'trap', 'rain'],
  },
}

export const DEFAULT_CLASS = 'knight'
