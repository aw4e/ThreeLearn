import { random } from './rng'
import type { Body } from '../types'

// sqrt of the sum is several times faster than Math.hypot, and these run for every pair each step
export function distance(a: Body, b: Body) {
  const dx = b.x - a.x
  const dz = b.z - a.z
  return Math.sqrt(dx * dx + dz * dz)
}

export function touching(a: Body, b: Body) {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const reach = a.radius + b.radius
  return dx * dx + dz * dz < reach * reach
}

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
