import { NUMBER_LIFE } from '../../config/game'
import { useGame } from '../../game/store'
import { world } from '../../game/world'
import { toScreen } from '../../lib/view'
import { usePool } from './usePool'

const POOL = 40

function step(items: HTMLElement[]) {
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
    const scale = pop * (n.big ? 1.35 : 1)
    el.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%) scale(${scale})`
    el.style.opacity = String(1 - t * t)
    const kind = n.big ? 'dmg big' : 'dmg'
    if (el.className !== kind) {
      el.className = kind
    }
    const text = String(Math.max(1, Math.round(n.amount)))
    if (el.textContent !== text) {
      el.textContent = text
    }
  })
}

export function DamageNumbers() {
  const root = usePool(step)

  return (
    <div ref={root} className="dmg-layer" aria-hidden="true">
      {Array.from({ length: POOL }, (_, i) => (
        <div key={i} className="dmg" />
      ))}
    </div>
  )
}
