import { useGame } from './store'

const DEAD_ZONE = 0.2
// Buttons by the standard gamepad layout
const A = 0
const START = 9
const DPAD = { up: 12, down: 13, left: 14, right: 15 }

const pad = { x: 0, z: 0 }
const was = new Set<number>()
let nextMove = 0

// Stick or d-pad as a movement direction no longer than 1, from the first pad that is connected
export const padAxis = () => pad

function active() {
  for (const gamepad of navigator.getGamepads?.() ?? []) if (gamepad?.connected) return gamepad
  return null
}

// Edge only: true on the frame a button goes down
function pressed(gamepad: Gamepad, index: number) {
  const down = !!gamepad.buttons[index]?.pressed
  const fresh = down && !was.has(index)
  if (down) was.add(index)
  else was.delete(index)
  return fresh
}

// While a menu or card offer is up, the pad walks focus across its buttons and A presses one
function navigate(direction: number, press: boolean) {
  const buttons = Array.from(document.querySelectorAll<HTMLElement>('.overlay button'))
  if (!buttons.length) return
  const at = buttons.indexOf(document.activeElement as HTMLElement)
  if (press && at >= 0) {
    buttons[at].click()
    return
  }
  if (!direction && !press) return
  const to = at < 0 ? 0 : (at + direction + buttons.length) % buttons.length
  buttons[to].focus()
}

function poll(time: number) {
  const gamepad = active()
  pad.x = pad.z = 0
  if (gamepad) {
    const dx = gamepad.axes[0] || (gamepad.buttons[DPAD.right]?.pressed ? 1 : 0) - (gamepad.buttons[DPAD.left]?.pressed ? 1 : 0)
    const dz = gamepad.axes[1] || (gamepad.buttons[DPAD.down]?.pressed ? 1 : 0) - (gamepad.buttons[DPAD.up]?.pressed ? 1 : 0)
    const length = Math.hypot(dx, dz)
    if (length > DEAD_ZONE) {
      // Stretch what is left past the dead zone back to a full range
      const scaled = Math.min(1, (length - DEAD_ZONE) / (1 - DEAD_ZONE))
      pad.x = (dx / length) * scaled
      pad.z = (dz / length) * scaled
    }

    const status = useGame.getState().status
    if (pressed(gamepad, START) && (status === 'playing' || status === 'paused')) useGame.getState().togglePause()
    const a = pressed(gamepad, A)
    if (status !== 'playing') {
      // Moving focus repeats while the stick is held, but not every frame
      let direction = 0
      if (length > 0.6 && time > nextMove) {
        direction = dx + dz > 0 ? 1 : -1
        nextMove = time + (nextMove ? 220 : 380)
      }
      if (length <= 0.6) nextMove = 0
      navigate(direction, a)
    }
  }
  requestAnimationFrame(poll)
}

export function bindGamepad() {
  const frame = requestAnimationFrame(poll)
  return () => cancelAnimationFrame(frame)
}
