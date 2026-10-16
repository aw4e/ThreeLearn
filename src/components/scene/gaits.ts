import type { GaitProfile } from '../../types'

const gait = (stride: number, swing: number, bob: number, sway: number, lean = 1): GaitProfile => ({
  stride,
  swing,
  bob,
  sway,
  lean,
})

export const DEFAULT_GAIT = gait(1, 1, 1, 0.03)

export const GAITS: Record<string, GaitProfile> = {
  knight: gait(1.1, 1, 1, 0.035),
  wizard: gait(1, 0.8, 0.9, 0.025),
  archer: gait(0.85, 1.15, 1, 0.025, 1.3),

  grunt: gait(1, 1, 1, 0.04),
  runner: gait(0.7, 1.3, 1.2, 0.03, 1.8),
  swarmer: gait(0.6, 1.1, 1.4, 0.1),
  cultist: gait(1.1, 0.7, 0.8, 0.02),
  brute: gait(1.5, 0.85, 1.5, 0.09),
  elite: gait(1.3, 0.9, 1.3, 0.06),
  ghoul: gait(1, 1.2, 1.2, 0.07),
  wraith: gait(1.2, 0.3, 0.5, 0.01),

  wolf: gait(0.65, 1.15, 1.2, 0.02, 1.5),
  frostwolf: gait(0.65, 1.15, 1.2, 0.02, 1.5),
  bull: gait(1.4, 0.9, 1.6, 0.05),
  gargoyle: gait(1.5, 0.6, 1.8, 0.04),
  imp: gait(0.8, 1, 1.4, 0.05),
  wisp: gait(1, 0.4, 2.5, 0.1),

  'boss-ogre': gait(1.8, 0.8, 2, 0.08),
  'boss-troll': gait(1.7, 0.85, 2, 0.09),
  'boss-golem': gait(2.2, 0.6, 2.2, 0.05),
  'boss-yeti': gait(1.8, 0.8, 2, 0.08),
  'boss-demon': gait(1.6, 0.85, 1.8, 0.06),
  'boss-lich': gait(1.5, 0.3, 0.8, 0.01),
}
