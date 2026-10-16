import { padAxis } from './gamepad'
import { useGame } from '../game/store'
import type { AxisPair, Keys } from '../types'

const ARROWS: Record<string, AxisPair> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
}

let builtFrom: Keys | null = null
let directions: Record<string, AxisPair> = ARROWS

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

const stick = { x: 0, z: 0 }

export function setStick(x: number, z: number) {
  stick.x = x
  stick.z = z
}

const onKeyDown = (event: KeyboardEvent) => pressed.add(event.code)
const onKeyUp = (event: KeyboardEvent) => pressed.delete(event.code)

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

export function readAxis() {
  if (stick.x || stick.z) {
    return { x: stick.x, z: stick.z }
  }
  const pad = padAxis()
  if (pad.x || pad.z) {
    return { x: pad.x, z: pad.z }
  }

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
