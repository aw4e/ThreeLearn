import { useEffect, useRef } from 'react'
import { NUMBER_LIFE } from '../game/config'
import { useGame } from '../game/store'
import { world } from '../game/world'
import { toScreen } from './view'

const POOL = 40

// Numbers that float up from enemies that were hit. A fixed set of elements is moved by hand every
// frame, because there can be dozens at once and each lives for under a second.
export function DamageNumbers() {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const items = Array.from(root.current!.children) as HTMLElement[]
    let frame = 0
    const tick = () => {
      const on = useGame.getState().showNumbers
      items.forEach((el, i) => {
        const n = on ? world.numbers[i] : undefined
        const at = n && toScreen(n.x, 1.1 + (n.age / NUMBER_LIFE) * 1.3, n.z)
        if (!n || !at) {
          el.style.display = 'none'
          return
        }
        const t = n.age / NUMBER_LIFE
        const pop = n.age < 0.1 ? 1.4 - n.age * 4 : 1
        el.style.display = 'block'
        el.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%) scale(${pop * (n.big ? 1.35 : 1)})`
        el.style.opacity = String(1 - t * t)
        el.className = n.big ? 'dmg big' : 'dmg'
        const text = String(Math.max(1, Math.round(n.amount)))
        if (el.textContent !== text) el.textContent = text
      })
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <div ref={root} className="dmg-layer" aria-hidden="true">
      {Array.from({ length: POOL }, (_, i) => (
        <div key={i} className="dmg" />
      ))}
    </div>
  )
}
