import type { Look } from './EntityLayer'
import type { Corpse, Zone } from '../game/world'

// What a look needs to know about the thing it animates, so zones and hazards can share them
export type Timed = Pick<Zone, 'x' | 'z' | 'age' | 'wait' | 'span' | 'life'> & { angle?: number }

const ease = (p: number) => 1 - (1 - p) ** 3
const progress = (zone: Timed) => Math.min(1, zone.age / zone.span)

// A ring that bursts out of the caster and thins as it goes
export const waveLook = (zone: Timed): Look => {
  const p = progress(zone)
  return { scale: 0.15 + 0.85 * ease(p), fade: 1.3 * (1 - p) ** 1.4, spin: zone.age * 2 }
}

// A sweep of the blade: the crescent swings round to where the hero is facing and thins out
export const slashLook = (zone: Timed): Look => {
  const p = progress(zone)
  const facing = -(zone.angle ?? 0)
  return { scale: 0.7 + 0.4 * ease(p), fade: 1.4 * (1 - p) ** 1.3, spin: facing + 0.9 - 1.8 * ease(p) }
}

// An arrow coming straight down onto its target
export const arrowFall = (zone: Timed): Look => {
  if (zone.age >= zone.wait) return { scale: 0 }
  const p = zone.age / zone.wait
  return { scale: 0.6, lift: (1 - p) ** 1.4 * 11 }
}

// A defeated enemy is drawn up and away, faster and faster, and shrinks to nothing as it goes
export const corpseLook = (corpse: Corpse): Look => {
  const t = Math.min(1, corpse.age / corpse.span)
  return { scale: Math.max(0.01, (1 - t) ** 0.8), lift: corpse.radius * 9 * t * t }
}

// A halo floats over a defeated enemy so it can be told apart from the living, and fades as it is drawn up with it
export const haloLook = (corpse: Corpse): Look => {
  const t = Math.min(1, corpse.age / corpse.span)
  const bob = Math.sin(corpse.age * 9) * corpse.radius * 0.08
  return { scale: Math.max(0.01, (1 - t) ** 0.8), lift: corpse.radius * (2.3 + 9 * t * t) + bob, fade: Math.min(1, (1 - t) * 3) }
}

// A banner or trap: fades in, stays steady and fades out, turning slowly
export const steadyLook = (zone: Timed): Look => {
  const rise = Math.min(1, zone.age / 0.3)
  const fall = Math.min(1, zone.life / 0.5)
  return { scale: 0.7 + 0.3 * ease(rise), fade: rise * fall * 0.85, spin: zone.age * 0.3 }
}

// A banner rising out of the ground
export const bannerLook = (zone: Timed): Look => {
  const rise = Math.min(1, zone.age / 0.35)
  const fall = Math.min(1, zone.life / 0.4)
  return { scale: ease(rise) * fall }
}

// A pool fades in, bubbles and flickers while it burns, then dies down
export const poolLook = (zone: Timed): Look => {
  const rise = Math.min(1, zone.age / 0.25)
  const fall = Math.min(1, zone.life / 0.6)
  const flicker = 0.8 + 0.2 * Math.sin(zone.age * 11 + zone.x)
  return {
    scale: (0.6 + 0.4 * ease(rise)) * (1 + 0.04 * Math.sin(zone.age * 5 + zone.z)),
    fade: rise * fall * flicker * 0.9,
    spin: zone.age * 0.5,
  }
}

// Where a strike will land: a mark that tightens and pulses faster, then flares as it hits
export const markLook = (zone: Timed): Look => {
  if (zone.age < zone.wait) {
    const p = zone.age / zone.wait
    return { scale: 1.25 - 0.25 * p, fade: (0.3 + 0.7 * p) * (0.75 + 0.25 * Math.sin(zone.age * (14 + 30 * p))), spin: zone.age * 1.5 }
  }
  const q = (zone.age - zone.wait) / (zone.span - zone.wait)
  return { scale: 1.1 + 0.6 * ease(q), fade: 2 * (1 - q) ** 2, spin: zone.age * 2 }
}

// The blast ring after the hit
export const blastLook = (zone: Timed): Look => {
  if (zone.age < zone.wait) return { fade: 0 }
  const q = (zone.age - zone.wait) / (zone.span - zone.wait)
  return { scale: 0.2 + 1.5 * ease(q), fade: 1.6 * (1 - q) ** 1.5, spin: -zone.age * 3 }
}
