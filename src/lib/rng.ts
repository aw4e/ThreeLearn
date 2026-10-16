let state = 1

export function seedRandom(seed: number) {
  state = seed >>> 0
}

export const newSeed = () => (Math.random() * 2 ** 32) >>> 0

export function random() {
  state = (state + 0x6d2b79f5) >>> 0
  let t = state
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
}
