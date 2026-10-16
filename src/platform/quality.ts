import { FEEL } from './config'
import { useGame } from './store'
import type { Quality } from './store'

// What each quality tier spends: how many particles and ambient motes, whether props cast
// shadows, and how sharp the picture is drawn
export interface Tier {
  particles: number
  ambient: number
  shadows: boolean
  mist: boolean
  dpr: number
}

export const TIERS: Tier[] = [
  { particles: 0.4, ambient: 0.35, shadows: false, mist: false, dpr: 1 },
  { particles: 0.7, ambient: 0.7, shadows: true, mist: true, dpr: 1 },
  { particles: 1, ambient: 1, shadows: true, mist: true, dpr: 1.5 },
]

const RANK: Record<Exclude<Quality, 'auto'>, number> = { low: 0, medium: 1, high: 2 }

export const tierIndex = (state: { quality: Quality; autoTier: number }) =>
  state.quality === 'auto' ? state.autoTier : RANK[state.quality]

// For code outside React
export const tier = () => TIERS[tierIndex(useGame.getState())]
export const particleLimit = () => Math.round(FEEL.maxParticles * tier().particles)

// For components, which redraw only when the tier changes
export const useTier = () => TIERS[useGame((state) => tierIndex(state))]
