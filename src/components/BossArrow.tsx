import { useEffect, useRef } from 'react'
import { world } from '../game/world'

// Closer than this the boss is already on screen
const VISIBLE = 12
const SIZE = 24

// Points at the boss from the screen edge while it is out of view. It moves the element
// directly every frame, because the boss position lives in the world and not in React.
export function BossArrow() {
  const arrow = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let frame = 0
    const tick = () => {
      const el = arrow.current
      const boss = world.enemies.find((e) => e.def.boss)
      if (el) {
        const dx = boss ? boss.x - world.player.x : 0
        const dz = boss ? boss.z - world.player.z : 0
        if (!boss || Math.hypot(dx, dz) < VISIBLE) {
          el.style.display = 'none'
        } else {
          // Screen x is world x, screen y is world z, so one angle serves both
          const angle = Math.atan2(dz, dx)
          const x = innerWidth / 2 + Math.cos(angle) * innerWidth * 0.42 - SIZE / 2
          const y = innerHeight / 2 + Math.sin(angle) * innerHeight * 0.38 - SIZE / 2
          el.style.display = 'block'
          el.style.transform = `translate(${x}px, ${y}px) rotate(${angle}rad)`
        }
      }
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <div ref={arrow} className="boss-arrow">
      ➤
    </div>
  )
}
