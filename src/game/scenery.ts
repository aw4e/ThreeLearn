import { STAGES } from '../data/stages'
import { TRANSITION } from '../config/game'
import { PROPS, scatter } from './terrain'
import { useGame } from './store'
import { world } from './world'
import type { Body } from '../types'

const grow = (gap: number) => {
  const t = Math.min(1, Math.max(0, gap / TRANSITION.edge))
  return t * t * (3 - 2 * t)
}

let drawnFrame = -1
let drawn: Body[] = []

export function drawnProps() {
  if (drawnFrame === world.frame) {
    return drawn
  }
  drawnFrame = world.frame

  const current = STAGES[useGame.getState().stage].props
  const t = world.transition
  if (!t) {
    return (drawn = scatter(PROPS, current, world.player))
  }

  const front = t.age * TRANSITION.speed
  const away = (b: Body) => Math.hypot(b.x - t.x, b.z - t.z)
  const grown = scatter(PROPS, current, world.player).map((b) => ({
    ...b,
    scale: grow(front - away(b)),
  }))
  const fading = scatter(PROPS, STAGES[t.from].props, world.player).map((b) => ({
    ...b,
    scale: grow(away(b) - front),
  }))
  return (drawn = [...grown, ...fading].filter((b) => b.scale! > 0.01))
}
