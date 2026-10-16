// Everything that changes the outcome of a run draws from this generator, so the same
// seed and the same inputs always play out the same way. Looks that do not affect the
// outcome, like particles and screen shake, keep using Math.random.
let state = 1

export function seedRandom(seed: number) {
  state = seed >>> 0
}

export const newSeed = () => (Math.random() * 2 ** 32) >>> 0

// mulberry32, a small fast generator with good spread
export function random() {
  state = (state + 0x6d2b79f5) >>> 0
  let t = state
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
}
