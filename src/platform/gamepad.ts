import { useGame } from '../game/store'

const DEAD_ZONE = 0.2

const A = 0
const START = 9
const DPAD = { up: 12, down: 13, left: 14, right: 15 }

const pad = { x: 0, z: 0 }
const was = new Set<number>()
let nextMove = 0

export const padAxis = () => pad

function active() {
  for (const gamepad of navigator.getGamepads?.() ?? []) {
    if (gamepad?.connected) {
      return gamepad
    }
  }
  return null
}

function pressed(gamepad: Gamepad, index: number) {
  const down = !!gamepad.buttons[index]?.pressed
  const fresh = down && !was.has(index)
  if (down) {
    was.add(index)
  } else {
    was.delete(index)
  }
  return fresh
}

const held = (gamepad: Gamepad, index: number) => (gamepad.buttons[index]?.pressed ? 1 : 0)

const dpad = (gamepad: Gamepad, negative: number, positive: number) =>
  held(gamepad, positive) - held(gamepad, negative)

function navigate(direction: number, press: boolean) {
  const buttons = Array.from(document.querySelectorAll<HTMLElement>('.overlay button'))
  if (!buttons.length) {
    return
  }
  const at = buttons.indexOf(document.activeElement as HTMLElement)
  if (press && at >= 0) {
    buttons[at].click()
    return
  }
  if (!direction && !press) {
    return
  }
  const to = at < 0 ? 0 : (at + direction + buttons.length) % buttons.length
  buttons[to].focus()
}

function poll(time: number) {
  const gamepad = active()
  pad.x = pad.z = 0
  if (gamepad) {
    const dx = gamepad.axes[0] || dpad(gamepad, DPAD.left, DPAD.right)
    const dz = gamepad.axes[1] || dpad(gamepad, DPAD.up, DPAD.down)
    const length = Math.hypot(dx, dz)
    if (length > DEAD_ZONE) {
      const scaled = Math.min(1, (length - DEAD_ZONE) / (1 - DEAD_ZONE))
      pad.x = (dx / length) * scaled
      pad.z = (dz / length) * scaled
    }

    const status = useGame.getState().status
    if (pressed(gamepad, START) && (status === 'playing' || status === 'paused')) {
      useGame.getState().togglePause()
    }
    const a = pressed(gamepad, A)
    if (status !== 'playing') {
      let direction = 0
      if (length > 0.6 && time > nextMove) {
        direction = dx + dz > 0 ? 1 : -1
        nextMove = time + (nextMove ? 220 : 380)
      }
      if (length <= 0.6) {
        nextMove = 0
      }
      navigate(direction, a)
    }
  }
  requestAnimationFrame(poll)
}

export function bindGamepad() {
  const frame = requestAnimationFrame(poll)
  return () => cancelAnimationFrame(frame)
}
