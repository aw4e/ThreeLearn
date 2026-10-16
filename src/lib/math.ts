import { random } from './rng'

export interface Body {
  x: number
  z: number
  radius: number
  color?: string
  // How far it has risen above where it is drawn, for things that float up
  lift?: number
  // Heading in radians on the ground, for sprites that point somewhere
  angle?: number
  // Where the body was a step ago, so drawing can glide between steps
  px?: number
  pz?: number
  // The heading a sprite is drawn with, which turns towards angle instead of snapping
  look?: number
  // Where a model was last drawn, how far its stride has come and how hard it is walking
  fx?: number
  fz?: number
  walk?: number
  gait?: number
  // The weapon the body just used and which way, so its model can act it out
  // Drawn size multiplier, for things that grow in or shrink away
  scale?: number
  cast?: { kind: string; angle: number; age: number }
}

export const distance = (a: Body, b: Body) => Math.hypot(b.x - a.x, b.z - a.z)

export const touching = (a: Body, b: Body) =>
  distance(a, b) < a.radius + b.radius

export function moveToward(body: Body, target: Body, speed: number, dt: number) {
  const dist = distance(body, target) || 1
  body.x += ((target.x - body.x) / dist) * speed * dt
  body.z += ((target.z - body.z) / dist) * speed * dt
}

export function nearest<T extends Body>(bodies: T[], origin: Body, maxDistance: number) {
  let best: T | undefined
  let bestDistance = maxDistance
  for (const body of bodies) {
    const dist = distance(body, origin)
    if (dist < bestDistance) {
      best = body
      bestDistance = dist
    }
  }
  return best
}

export const shuffle = <T>(list: T[]) =>
  list
    .map((item) => ({ item, key: random() }))
    .sort((a, b) => a.key - b.key)
    .map(({ item }) => item)

export function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  return `${minutes}:${seconds}`
}
