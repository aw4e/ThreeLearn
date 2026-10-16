import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { clampFov } from '../../config/game'
import { setStick } from '../../platform/input'
import { useGame } from '../../game/store'
import type { PinchState, TouchPoint } from '../../types'

const RADIUS = 60
const DEAD_ZONE = 0.15

export function Joystick() {
  const playing = useGame((s) => s.status === 'playing')
  return playing ? <Stick /> : null
}

function Stick() {
  const [touch, setTouch] = useState<TouchPoint | null>(null)
  const pointer = useRef<number | null>(null)
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<PinchState | null>(null)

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
    if (event.pointerType === 'mouse') {
      return
    }
    const { clientX: x, clientY: y, pointerId } = event
    fingers.current.set(pointerId, { x, y })
    event.currentTarget.setPointerCapture(pointerId)

    if (fingers.current.size === 1) {
      pointer.current = pointerId
      setTouch({ originX: x, originY: y, x, y })
    } else if (fingers.current.size === 2) {
      release()
      pinch.current = { distance: gap(), fov: useGame.getState().fov }
    }
  }

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const finger = fingers.current.get(event.pointerId)
    if (!finger) {
      return
    }
    finger.x = event.clientX
    finger.y = event.clientY

    if (pinch.current) {
      const { distance, fov } = pinch.current
      useGame.getState().setFov(clampFov((fov * distance) / gap()))
      return
    }
    if (event.pointerId !== pointer.current || !touch) {
      return
    }

    const dx = event.clientX - touch.originX
    const dy = event.clientY - touch.originY
    const length = Math.hypot(dx, dy)
    const reach = Math.min(length, RADIUS)
    const strength = Math.max(0, (reach / RADIUS - DEAD_ZONE) / (1 - DEAD_ZONE))
    const [ux, uy] = [dx / (length || 1), dy / (length || 1)]

    setStick(ux * strength, uy * strength)
    setTouch({ ...touch, x: touch.originX + ux * reach, y: touch.originY + uy * reach })
  }

  const onUp = (event: PointerEvent<HTMLDivElement>) => {
    fingers.current.delete(event.pointerId)
    if (fingers.current.size < 2) {
      pinch.current = null
    }
    if (event.pointerId === pointer.current) {
      release()
    }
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
