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
      { from: 0, enemy: 'grunt', interval: 0.6 },
      { from: 8, enemy: 'runner', interval: 1.1 },
      { from: 10, enemy: 'swarmer', interval: 10, pattern: 'swarm', count: 10 },
      { from: 15, enemy: 'bat', interval: 18, pattern: 'line', count: 10 },
      { from: 20, enemy: 'bull', interval: 4 },
      { from: 25, enemy: 'elite', interval: 28 },
      { from: 30, enemy: 'brute', interval: 3 },
      { from: 40, enemy: 'grunt', interval: 30, pattern: 'ring', count: 16 },
      { from: 120, enemy: 'boss-demon', interval: BOSS_REPEAT },
    ],
  },
]
