import type { AmbientMood, FireSpec } from '../../types'

export const MOODS: AmbientMood[] = [
  {
    drifts: [
      {
        count: 50,
        colors: ['#f6f27a', '#c8ff7a'],
        size: [0.26, 0.42],
        glow: true,
        rise: 0,
        drift: [0.15, 0.1],
        sway: 1.2,
        height: [0.4, 2.8],
        twinkle: true,
      },
      {
        count: 26,
        colors: ['#e9f5a8', '#f3b6c8', '#d7e86a'],
        size: [0.14, 0.24],
        rise: -0.45,
        drift: [1.4, 0.5],
        sway: 1.4,
        height: [0, 7],
      },
    ],
  },
  {
    drifts: [
      {
        count: 44,
        colors: ['#9a968a', '#7d7a70'],
        size: [0.06, 0.11],
        glow: true,
        rise: 0.04,
        drift: [0.25, 0.1],
        sway: 0.5,
        height: [0.3, 6],
      },
    ],
  },
  {
    drifts: [
      {
        count: 36,
        colors: ['#7fe8d8', '#a8ffd8', '#6ab8ff'],
        size: [0.4, 0.65],
        glow: true,
        rise: 0.28,
        drift: [0.2, 0.15],
        sway: 1.6,
        height: [0.3, 4.5],
        twinkle: true,
      },
    ],
    mist: { color: '#a8c8d0', opacity: 0.2, drift: [0.7, 0.2] },
  },
  {
    drifts: [
      {
        count: 120,
        colors: ['#ffffff', '#e6f2ff'],
        size: [0.07, 0.15],
        rise: -1.3,
        drift: [-0.7, 0.2],
        sway: 0.9,
        height: [0, 9],
      },
    ],
    mist: { color: '#ffffff', opacity: 0.08, drift: [1.1, 0.3] },
  },
  {
    drifts: [
      {
        count: 64,
        colors: ['#ff7a2a', '#ffb347', '#ff4a1a'],
        size: [0.14, 0.26],
        glow: true,
        rise: 1.1,
        drift: [0.5, 0.2],
        sway: 0.7,
        height: [0, 8],
      },
      {
        count: 34,
        colors: ['#3a3030', '#2a2424'],
        size: [0.09, 0.15],
        rise: -0.25,
        drift: [0.8, 0.3],
        sway: 0.9,
        height: [0, 7],
      },
    ],
  },
  {
    drifts: [
      {
        count: 46,
        colors: ['#b6ff5a', '#7aff9a', '#dfff7a'],
        size: [0.22, 0.4],
        glow: true,
        rise: 0.05,
        drift: [0.1, 0.1],
        sway: 1.3,
        height: [0.3, 3],
        twinkle: true,
      },
    ],
    mist: { color: '#8fb080', opacity: 0.24, drift: [0.5, 0.15] },
  },
  {
    drifts: [
      {
        count: 52,
        colors: ['#c07aff', '#8a5aff', '#e0a8ff'],
        size: [0.18, 0.34],
        glow: true,
        rise: 0.6,
        drift: [0.2, 0.2],
        sway: 1,
        height: [0, 7],
        twinkle: true,
      },
      {
        count: 20,
        colors: ['#ff8a3a', '#ffb347'],
        size: [0.08, 0.14],
        glow: true,
        rise: 0.9,
        drift: [0.3, 0.1],
        sway: 0.7,
        height: [0, 6],
      },
    ],
    mist: { color: '#8a6aa8', opacity: 0.1, drift: [0.6, 0.2] },
  },
]

export const FIRES: Record<string, FireSpec> = {
  'prop-court-torch': { color: '#ffb347', height: 1.55, glow: 2.4, sparks: 3 },
  'prop-ember-brazier': { color: '#ff7a2a', height: 0.95, glow: 2.8, sparks: 3 },
  'prop-keep-brazier': { color: '#ff9a4a', height: 0.95, glow: 2.8, sparks: 3 },
  'prop-grave-lantern': { color: '#b8ffd8', height: 1.25, glow: 2.2, sparks: 1 },
  'prop-snow-crystal': { color: '#9fe8ff', height: 1.0, glow: 2.2, sparks: 1 },
  'prop-ember-lavarock': { color: '#ff5a1a', height: 0.35, glow: 2.4, sparks: 2 },
  'prop-swamp-mushroom': { color: '#9aff8a', height: 0.85, glow: 1.8, sparks: 1 },
}
