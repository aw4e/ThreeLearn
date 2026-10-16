import { useGame } from '../../game/store'
import { world } from '../../game/world'
import { toScreen, view } from '../../lib/view'
import type { EdgeMark } from '../../types'
import { usePool } from './usePool'

const POOL = 16
const MARGIN = 36

const DANGER_REACH = 26
const MAX_DANGER = 5

const BIG_GEM = 50

function collectMarks(): EdgeMark[] {
  const status = useGame.getState().status
  if (status !== 'playing' && status !== 'paused') {
    return []
  }

  const { player } = world
  const marks: EdgeMark[] = []
  const boss = world.enemies.find((e) => e.def.boss)
  if (boss) {
    marks.push({ at: boss, kind: 'boss' })
  }
  for (const chest of world.chests) {
    marks.push({ at: chest, kind: 'chest' })
  }
  for (const gem of world.gems) {
    if (gem.value >= BIG_GEM) {
      marks.push({ at: gem, kind: 'gem' })
    }
  }

  const away = (e: { x: number; z: number }) => Math.hypot(e.x - player.x, e.z - player.z)
  const shooters = world.enemies
    .filter((e) => e.def.attacks && !e.def.boss && away(e) < DANGER_REACH)
    .sort((a, b) => away(a) - away(b))
  for (const shooter of shooters.slice(0, MAX_DANGER)) {
    marks.push({ at: shooter, kind: 'danger' })
  }
  return marks
}

function step(items: HTMLElement[]) {
  let used = 0
  for (const { at, kind } of collectMarks()) {
    if (used >= POOL) {
      break
    }
    const spot = toScreen(at.x, 0.5, at.z, MARGIN)
    if (!spot || spot.inside) {
      continue
    }
    const dx = spot.x - view.width / 2
    const dy = spot.y - view.height / 2
    const reach = Math.min(
      (view.width / 2 - MARGIN) / (Math.abs(dx) || 1),
      (view.height / 2 - MARGIN) / (Math.abs(dy) || 1),
    )
    const angle = Math.atan2(dy, dx)
    const el = items[used++]
    el.style.display = 'block'
    el.className = `edge ${kind}`
    const x = view.width / 2 + dx * reach
    const y = view.height / 2 + dy * reach
    el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${angle}rad)`
  }
  for (; used < POOL; used++) {
    items[used].style.display = 'none'
  }
}

export function EdgeMarkers() {
  const root = usePool(step)

  return (
    <div ref={root} aria-hidden="true">
      {Array.from({ length: POOL }, (_, i) => (
        <div key={i} className="edge">
          ➤
        </div>
      ))}
    </div>
  )
}
