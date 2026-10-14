import type { Keys } from './config'
import { padAxis } from './gamepad'
import { useGame } from './store'

type Direction = [number, number]

const ARROWS: Record<string, Direction> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
}

// The movement table is rebuilt only when the player changes a key
let builtFrom: Keys | null = null
let directions: Record<string, Direction> = ARROWS

function directionsFor(keys: Keys) {
  if (keys !== builtFrom) {
    builtFrom = keys
    directions = {
      ...ARROWS,
      [keys.up]: [0, -1],
      [keys.down]: [0, 1],
      [keys.left]: [-1, 0],
      [keys.right]: [1, 0],
    }
  }
  return directions
}

const pressed = new Set<string>()

export const isTouch = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0

// The on-screen stick, already scaled to a length of at most 1 with a dead zone applied
const stick = { x: 0, z: 0 }

export function setStick(x: number, z: number) {
  stick.x = x
  stick.z = z
}

const onKeyDown = (event: KeyboardEvent) => pressed.add(event.code)
const onKeyUp = (event: KeyboardEvent) => pressed.delete(event.code)

// Key releases are missed while the window is unfocused, so forget every held key
const releaseAll = () => pressed.clear()

export function bindInput() {
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', releaseAll)
  document.addEventListener('visibilitychange', releaseAll)
  return () => {
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    window.removeEventListener('blur', releaseAll)
    document.removeEventListener('visibilitychange', releaseAll)
  }
}

// Unit-length movement direction so diagonals are not faster
export function readAxis() {
  if (stick.x || stick.z) return { x: stick.x, z: stick.z }
  const pad = padAxis()
  if (pad.x || pad.z) return { x: pad.x, z: pad.z }

  const table = directionsFor(useGame.getState().keys)
  let x = 0
  let z = 0
  for (const code of pressed) {
    const [dx, dz] = table[code] ?? [0, 0]
    x += dx
    z += dz
  }
  const length = Math.hypot(x, z) || 1
  return { x: x / length, z: z / length }
}
