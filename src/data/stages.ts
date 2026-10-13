// How a wave puts its enemies on the field:
// scatter - one enemy at a random angle
// swarm   - count enemies bunched around one spot
// ring    - count enemies spread evenly all around the player
// line    - count enemies in a row marching straight across the field
export type Pattern = 'scatter' | 'swarm' | 'ring' | 'line'

// A wave fires every interval seconds once the stage has run for from seconds
export interface Wave {
  from: number
  enemy: string
  interval: number
  pattern?: Pattern
  count?: number
}

export interface StageDef {
  name: string
  icon: string
  background: string
  // Ground texture and scenery sprites, file names in public/sprites
  ground: string
  props: string[]
  hpScale: number
  waves: Wave[]
}

// A stage only ends when its boss dies, so the boss wave fires once. The last
// stage has no next one, so its boss keeps coming back.
const ONCE = 9999
const BOSS_REPEAT = 90

export const STAGES: StageDef[] = [
  {
    name: 'Village Outskirts',
    icon: '🌾',
    background: '#2f5a2a',
    ground: 'ground-meadow',
    props: ['prop-meadow-tree', 'prop-meadow-fence', 'prop-meadow-haystack', 'prop-meadow-rock'],
    hpScale: 1,
    waves: [
      { from: 15, enemy: 'wolf', interval: 9, pattern: 'swarm', count: 4 },
      { from: 45, enemy: 'wolf', interval: 6, pattern: 'ring', count: 8 },
      { from: 0, enemy: 'grunt', interval: 1.4 },
      { from: 25, enemy: 'swarmer', interval: 14, pattern: 'swarm', count: 6 },
      { from: 35, enemy: 'runner', interval: 2.5 },
      { from: 50, enemy: 'bat', interval: 30, pattern: 'line', count: 6 },
      { from: 60, enemy: 'elite', interval: 50 },
      { from: 80, enemy: 'brute', interval: 9 },
      { from: 150, enemy: 'boss-ogre', interval: ONCE },
    ],
  },
  {
    name: 'Castle Courtyard',
    icon: '🏰',
    background: '#6e7076',
    ground: 'ground-courtyard',
    props: ['prop-court-pillar', 'prop-court-torch', 'prop-court-banner', 'prop-court-barrel'],
    hpScale: 1.5,
    waves: [
      { from: 20, enemy: 'gargoyle', interval: 12 },
      { from: 35, enemy: 'wolf', interval: 8, pattern: 'swarm', count: 6 },
      { from: 70, enemy: 'gargoyle', interval: 18, pattern: 'ring', count: 6 },
      { from: 0, enemy: 'grunt', interval: 0.9 },
      { from: 10, enemy: 'swarmer', interval: 12, pattern: 'swarm', count: 8 },
      { from: 15, enemy: 'runner', interval: 1.6 },
      { from: 25, enemy: 'bat', interval: 22, pattern: 'line', count: 8 },
      { from: 30, enemy: 'bull', interval: 7 },
      { from: 40, enemy: 'elite', interval: 35 },
      { from: 45, enemy: 'brute', interval: 5 },
      { from: 60, enemy: 'grunt', interval: 40, pattern: 'ring', count: 12 },
      { from: 150, enemy: 'boss-lich', interval: ONCE },
    ],
  },
  {
    name: 'Cursed Graveyard',
    icon: '🪦',
    background: '#4a3c48',
    ground: 'ground-graveyard',
    props: ['prop-grave-tombstone', 'prop-grave-tree', 'prop-grave-cross', 'prop-grave-lantern'],
    hpScale: 2,
    waves: [
      { from: 5, enemy: 'ghoul', interval: 1.4 },
      { from: 18, enemy: 'wraith', interval: 7 },
      { from: 50, enemy: 'ghoul', interval: 20, pattern: 'ring', count: 20 },
      { from: 70, enemy: 'wraith', interval: 24, pattern: 'swarm', count: 6 },
      { from: 0, enemy: 'grunt', interval: 0.6 },
      { from: 8, enemy: 'runner', interval: 1.1 },
      { from: 10, enemy: 'swarmer', interval: 10, pattern: 'swarm', count: 10 },
      { from: 15, enemy: 'bat', interval: 18, pattern: 'line', count: 10 },
      { from: 20, enemy: 'bull', interval: 4 },
      { from: 25, enemy: 'elite', interval: 28 },
      { from: 30, enemy: 'brute', interval: 3 },
      { from: 40, enemy: 'grunt', interval: 30, pattern: 'ring', count: 16 },
      { from: 120, enemy: 'boss-demon', interval: ONCE },
    ],
  },
  {
    name: 'Frostbitten Pass',
    icon: '❄️',
    background: '#9fb8d0',
    ground: 'ground-snow',
    props: ['prop-snow-pine', 'prop-snow-crystal', 'prop-snow-boulder', 'prop-snow-snowman'],
    hpScale: 2.6,
    waves: [
      { from: 8, enemy: 'frostwolf', interval: 5, pattern: 'swarm', count: 5 },
      { from: 28, enemy: 'wraith', interval: 8 },
      { from: 55, enemy: 'frostwolf', interval: 14, pattern: 'ring', count: 10 },
      { from: 70, enemy: 'gargoyle', interval: 14, pattern: 'swarm', count: 5 },
      { from: 0, enemy: 'grunt', interval: 0.55 },
      { from: 6, enemy: 'runner', interval: 0.9 },
      { from: 10, enemy: 'swarmer', interval: 9, pattern: 'swarm', count: 12 },
      { from: 14, enemy: 'bull', interval: 3.5 },
      { from: 18, enemy: 'bat', interval: 16, pattern: 'line', count: 12 },
      { from: 24, enemy: 'elite', interval: 22 },
      { from: 30, enemy: 'brute', interval: 2.6 },
      { from: 40, enemy: 'grunt', interval: 26, pattern: 'ring', count: 20 },
      { from: 120, enemy: 'boss-yeti', interval: ONCE },
    ],
  },
  {
    name: 'Ember Wastes',
    icon: '🌋',
    background: '#2a1c1a',
    ground: 'ground-ember',
    props: ['prop-ember-deadtree', 'prop-ember-lavarock', 'prop-ember-spike', 'prop-ember-brazier'],
    hpScale: 3.3,
    waves: [
      { from: 2, enemy: 'imp', interval: 1.0 },
      { from: 14, enemy: 'slime', interval: 6 },
      { from: 30, enemy: 'imp', interval: 16, pattern: 'ring', count: 24 },
      { from: 50, enemy: 'gargoyle', interval: 10, pattern: 'swarm', count: 6 },
      { from: 0, enemy: 'runner', interval: 0.6 },
      { from: 4, enemy: 'grunt', interval: 0.5 },
      { from: 8, enemy: 'swarmer', interval: 8, pattern: 'swarm', count: 14 },
      { from: 12, enemy: 'bull', interval: 3 },
      { from: 16, enemy: 'bat', interval: 14, pattern: 'line', count: 14 },
      { from: 20, enemy: 'elite', interval: 18 },
      { from: 26, enemy: 'brute', interval: 2.3 },
      { from: 36, enemy: 'grunt', interval: 22, pattern: 'ring', count: 24 },
      { from: 120, enemy: 'boss-golem', interval: ONCE },
    ],
  },
  {
    name: 'Murky Swamp',
    icon: '🐸',
    background: '#2e3a26',
    ground: 'ground-swamp',
    props: ['prop-swamp-tree', 'prop-swamp-reeds', 'prop-swamp-mushroom', 'prop-swamp-log'],
    hpScale: 4.1,
    waves: [
      { from: 4, enemy: 'wisp', interval: 1.0 },
      { from: 10, enemy: 'frog', interval: 2.2 },
      { from: 20, enemy: 'slime', interval: 5 },
      { from: 40, enemy: 'wisp', interval: 14, pattern: 'ring', count: 24 },
      { from: 60, enemy: 'ghoul', interval: 12, pattern: 'swarm', count: 10 },
      { from: 0, enemy: 'swarmer', interval: 4, pattern: 'swarm', count: 10 },
      { from: 3, enemy: 'grunt', interval: 0.45 },
      { from: 8, enemy: 'runner', interval: 0.6 },
      { from: 12, enemy: 'bull', interval: 2.6 },
      { from: 15, enemy: 'bat', interval: 12, pattern: 'line', count: 16 },
      { from: 18, enemy: 'elite', interval: 15 },
      { from: 24, enemy: 'brute', interval: 2 },
      { from: 32, enemy: 'grunt', interval: 20, pattern: 'ring', count: 28 },
      { from: 120, enemy: 'boss-troll', interval: ONCE },
    ],
  },
  {
    name: "Dragon's Keep",
    icon: '🐉',
    background: '#1a1424',
    ground: 'ground-keep',
    props: ['prop-keep-pillar', 'prop-keep-spire', 'prop-keep-skulls', 'prop-keep-brazier'],
    hpScale: 5,
    waves: [
      { from: 4, enemy: 'cultist', interval: 3.5 },
      { from: 9, enemy: 'imp', interval: 1.2 },
      { from: 18, enemy: 'whelp', interval: 7 },
      { from: 30, enemy: 'wraith', interval: 12, pattern: 'swarm', count: 8 },
      { from: 45, enemy: 'cultist', interval: 14, pattern: 'ring', count: 14 },
      { from: 70, enemy: 'whelp', interval: 16, pattern: 'ring', count: 8 },
      { from: 0, enemy: 'grunt', interval: 0.4 },
      { from: 2, enemy: 'runner', interval: 0.5 },
      { from: 6, enemy: 'swarmer', interval: 6, pattern: 'swarm', count: 16 },
      { from: 10, enemy: 'bull', interval: 2.2 },
      { from: 12, enemy: 'bat', interval: 10, pattern: 'line', count: 18 },
      { from: 15, enemy: 'elite', interval: 12 },
      { from: 20, enemy: 'brute', interval: 1.8 },
      { from: 28, enemy: 'grunt', interval: 18, pattern: 'ring', count: 32 },
      { from: 120, enemy: 'boss-dragon', interval: BOSS_REPEAT },
    ],
  },
]
