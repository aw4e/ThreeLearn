import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { clampFov } from '../game/config'
import { setStick } from '../game/input'
import { useGame } from '../game/store'

const RADIUS = 60
const DEAD_ZONE = 0.15

interface Touch {
  originX: number
  originY: number
  x: number
  y: number
}

// A floating stick: it appears wherever a finger lands and steers while it is held.
// It only exists while playing, so pausing or dying drops the stick for good.
export function Joystick() {
  const playing = useGame((s) => s.status === 'playing')
  return playing ? <Stick /> : null
}

interface Pinch {
  distance: number
  fov: number
}

function Stick() {
  const [touch, setTouch] = useState<Touch | null>(null)
  const pointer = useRef<number | null>(null)
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<Pinch | null>(null)

  useEffect(() => () => setStick(0, 0), [])

  const release = () => {
    pointer.current = null
    setStick(0, 0)
    setTouch(null)
  }

  const gap = () => {
    const [a, b] = [...fingers.current.values()]
    return Math.hypot(a.x - b.x, a.y - b.y) || 1
  }

  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse') return
    const { clientX: x, clientY: y, pointerId } = event
    fingers.current.set(pointerId, { x, y })
    event.currentTarget.setPointerCapture(pointerId)

    if (fingers.current.size === 1) {
      pointer.current = pointerId
      setTouch({ originX: x, originY: y, x, y })
    } else if (fingers.current.size === 2) {
      // A second finger turns the gesture into a pinch and drops the stick
      release()
      pinch.current = { distance: gap(), fov: useGame.getState().fov }
    }
  }

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const finger = fingers.current.get(event.pointerId)
    if (!finger) return
    finger.x = event.clientX
    finger.y = event.clientY

    if (pinch.current) {
      // Fingers apart zoom in, so the field of view shrinks by the same ratio
      const { distance, fov } = pinch.current
      useGame.getState().setFov(clampFov((fov * distance) / gap()))
      return
    }
    if (event.pointerId !== pointer.current || !touch) return

    const dx = event.clientX - touch.originX
    const dy = event.clientY - touch.originY
    const length = Math.hypot(dx, dy)
    const reach = Math.min(length, RADIUS)
    const strength = Math.max(0, (reach / RADIUS - DEAD_ZONE) / (1 - DEAD_ZONE))

    setStick((dx / (length || 1)) * strength, (dy / (length || 1)) * strength)
    setTouch({
      ...touch,
      x: touch.originX + (dx / (length || 1)) * reach,
      y: touch.originY + (dy / (length || 1)) * reach,
    })
  }

  const onUp = (event: PointerEvent<HTMLDivElement>) => {
    fingers.current.delete(event.pointerId)
    if (fingers.current.size < 2) pinch.current = null
    if (event.pointerId === pointer.current) release()
  }

  return (
    <div
      className="stick-zone"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      {touch && (
        <>
          <div className="stick-base" style={{ left: touch.originX, top: touch.originY }} />
          <div className="stick-knob" style={{ left: touch.x, top: touch.y }} />
        </>
      )}
    </div>
  )
}
