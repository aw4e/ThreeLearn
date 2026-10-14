import { useEffect, useRef } from 'react'
import { useGame } from '../game/store'
import { world } from '../game/world'
import type { Body } from '../game/utils'
import { toScreen, view } from './view'

const POOL = 16
const MARGIN = 36
// Shooters only matter while they are close enough to hit the hero
const DANGER_REACH = 26
const MAX_DANGER = 5
// Gems this valuable are worth walking to even when far away
const BIG_GEM = 50

interface Mark {
  at: Body
  kind: 'boss' | 'chest' | 'danger' | 'gem'
}

// Points from the screen edge at what is out of sight and worth knowing about: the boss, treasure,
// big gems, and shooters that are close enough to hit the hero from where it cannot see them. The
// elements are moved by hand every frame, since everything pointed at lives in the world.
export function EdgeMarkers() {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const items = Array.from(root.current!.children) as HTMLElement[]
    let frame = 0
    const tick = () => {
      const status = useGame.getState().status
      const marks: Mark[] = []
      if (status === 'playing' || status === 'paused') {
        const { player } = world
        const boss = world.enemies.find((e) => e.def.boss)
        if (boss) marks.push({ at: boss, kind: 'boss' })
        for (const chest of world.chests) marks.push({ at: chest, kind: 'chest' })
        for (const gem of world.gems) if (gem.value >= BIG_GEM) marks.push({ at: gem, kind: 'gem' })
        const shooters = world.enemies
          .filter((e) => e.def.attacks && !e.def.boss && Math.hypot(e.x - player.x, e.z - player.z) < DANGER_REACH)
          .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z))
        for (const shooter of shooters.slice(0, MAX_DANGER)) marks.push({ at: shooter, kind: 'danger' })
      }

      let used = 0
      for (const { at, kind } of marks) {
        if (used >= POOL) break
        const spot = toScreen(at.x, 0.5, at.z, MARGIN)
        if (!spot || spot.inside) continue
        const dx = spot.x - view.width / 2
        const dy = spot.y - view.height / 2
        const reach = Math.min((view.width / 2 - MARGIN) / (Math.abs(dx) || 1), (view.height / 2 - MARGIN) / (Math.abs(dy) || 1))
        const angle = Math.atan2(dy, dx)
        const el = items[used++]
        el.style.display = 'block'
        el.className = `edge ${kind}`
        el.style.transform = `translate(${view.width / 2 + dx * reach}px, ${view.height / 2 + dy * reach}px) translate(-50%, -50%) rotate(${angle}rad)`
      }
      for (; used < POOL; used++) items[used].style.display = 'none'
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [])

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
