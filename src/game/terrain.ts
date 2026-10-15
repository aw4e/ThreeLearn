import type { Body } from './utils'

// Every cell of a layer may hold one decoration, placed by hashing the cell
// coordinates. The same cell always gives the same result, so terrain is
// endless and stays put without storing anything.
export interface TerrainLayer {
  cell: number
  chance: number
  minRadius: number
  maxRadius: number
  seed: number
}

export const PROPS: TerrainLayer = {
  cell: 7,
  chance: 0.4,
  minRadius: 0.7,
  maxRadius: 1.2,
  seed: 2,
}

const VIEW_REACH = 35

// How much of a prop's size blocks movement, which is its trunk or base and not its crown
const SOLID: Record<string, number> = {
  'prop-meadow-tree': 0.25,
  'prop-meadow-fence': 0.45,
  'prop-meadow-haystack': 0.8,
  'prop-meadow-rock': 0.8,
  'prop-court-pillar': 0.4,
  'prop-court-torch': 0.15,
  'prop-court-banner': 0.15,
  'prop-court-barrel': 0.6,
  'prop-grave-tombstone': 0.5,
  'prop-grave-tree': 0.25,
  'prop-grave-cross': 0.2,
  'prop-grave-lantern': 0.15,
  'prop-snow-pine': 0.25,
  'prop-snow-crystal': 0.45,
  'prop-snow-boulder': 0.8,
  'prop-snow-snowman': 0.4,
  'prop-ember-deadtree': 0.25,
  'prop-ember-lavarock': 0.8,
  'prop-ember-spike': 0.4,
  'prop-ember-brazier': 0.35,
  'prop-swamp-tree': 0.25,
  'prop-swamp-reeds': 0.15,
  'prop-swamp-mushroom': 0.3,
  'prop-swamp-log': 0.6,
  'prop-keep-pillar': 0.4,
  'prop-keep-spire': 0.5,
  'prop-keep-skulls': 0.5,
  'prop-keep-brazier': 0.3,
}

// The circles around the player that bodies cannot walk into
export function obstacles(palette: string[], center: Body) {
  return scatter(PROPS, palette, center).map((prop) => ({
    x: prop.x,
    z: prop.z,
    radius: prop.radius * (SOLID[prop.color ?? ''] ?? 0.5),
  }))
}

// Integer hash mapped to [0, 1)
function hash(x: number, z: number, seed: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(seed, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32
}

// What scatter last built for each layer and palette. The result only changes when the player
// crosses into another cell, so every other frame reuses it instead of hashing and allocating
// every prop in view again.
const scattered = new WeakMap<TerrainLayer, WeakMap<string[], { key: string; bodies: Body[] }>>()

export function scatter(layer: TerrainLayer, palette: string[], center: Body) {
  const { cell, chance, minRadius, maxRadius, seed } = layer
  const first = (value: number) => Math.floor((value - VIEW_REACH) / cell)
  const last = (value: number) => Math.floor((value + VIEW_REACH) / cell)

  const key = `${first(center.x)},${last(center.x)},${first(center.z)},${last(center.z)}`
  let byPalette = scattered.get(layer)
  if (!byPalette) scattered.set(layer, (byPalette = new WeakMap()))
  const kept = byPalette.get(palette)
  if (kept?.key === key) return kept.bodies

  const bodies: Body[] = []
  byPalette.set(palette, { key, bodies })

  for (let cx = first(center.x); cx <= last(center.x); cx++) {
    for (let cz = first(center.z); cz <= last(center.z); cz++) {
      const roll = (n: number) => hash(cx, cz, seed * 10 + n)
      if (roll(0) > chance) continue

      bodies.push({
        x: (cx + roll(1)) * cell,
        z: (cz + roll(2)) * cell,
        radius: minRadius + roll(3) * (maxRadius - minRadius),
        color: palette[Math.floor(roll(4) * palette.length)],
      })
    }
  }
  return bodies
}
