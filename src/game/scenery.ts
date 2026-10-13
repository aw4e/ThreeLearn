import { STAGES } from '../data/stages'
import { TRANSITION } from './config'
import { PROPS, scatter } from './terrain'
import type { Body } from './utils'
import { useGame } from './store'
import { world } from './world'

// How big something is at a distance behind or ahead of the wave front: nothing at the front itself
const grow = (gap: number) => {
  const t = Math.min(1, Math.max(0, gap / TRANSITION.edge))
  return t * t * (3 - 2 * t)
}

let drawnFrame = -1
let drawn: Body[] = []

// The props to draw this frame. While the land changes, props of the old stage shrink away
// ahead of the wave and props of the new stage grow in behind it.
export function drawnProps() {
  if (drawnFrame === world.frame) return drawn
  drawnFrame = world.frame

  const current = STAGES[useGame.getState().stage].props
  const t = world.transition
  if (!t) return (drawn = scatter(PROPS, current, world.player))

  const front = t.age * TRANSITION.speed
  const away = (b: Body) => Math.hypot(b.x - t.x, b.z - t.z)
  const grown = scatter(PROPS, current, world.player).map((b) => ({ ...b, scale: grow(front - away(b)) }))
  const fading = scatter(PROPS, STAGES[t.from].props, world.player).map((b) => ({ ...b, scale: grow(away(b) - front) }))
  return (drawn = [...grown, ...fading].filter((b) => b.scale! > 0.01))
}
