import { FEEL } from '../config/game'
import { useGame } from '../game/store'
import type { Quality, QualityTier } from '../types'

export const TIERS: QualityTier[] = [
  { particles: 0.4, ambient: 0.35, shadows: false, mist: false, dpr: 1, lod: true },
  { particles: 0.7, ambient: 0.7, shadows: true, mist: true, dpr: 1, lod: false },
  { particles: 1, ambient: 1, shadows: true, mist: true, dpr: 1.5, lod: false },
]

const RANK: Record<Exclude<Quality, 'auto'>, number> = { low: 0, medium: 1, high: 2 }

export const tierIndex = (state: { quality: Quality; autoTier: number }) =>
  state.quality === 'auto' ? state.autoTier : RANK[state.quality]

export const tier = () => TIERS[tierIndex(useGame.getState())]
export const particleLimit = () => Math.round(FEEL.maxParticles * tier().particles)

export const useTier = () => TIERS[useGame((state) => tierIndex(state))]
