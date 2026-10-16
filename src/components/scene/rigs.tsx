import { useEffect, useRef } from 'react'
import type { PerspectiveCamera } from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, Fog } from 'three'
import { STAGES } from '../../data/stages'
import { CAMERA, FEEL, FOG, TIMESTEP, TRANSITION, clampFov } from '../../config/game'
import { useGame } from '../../game/store'
import { step } from '../../game/systems'
import { drawX, drawZ, snapshot, world } from '../../game/world'
import { view } from '../../lib/view'

export function GameLoop() {
  const spare = useRef(0)

  useFrame((_, frame) => {
    world.frame++
    const { dt, maxSteps } = TIMESTEP
    if (useGame.getState().status !== 'playing') {
      spare.current = 0
      world.alpha = 1
      return
    }

    spare.current = Math.min(spare.current + frame, dt * maxSteps)
    while (spare.current >= dt) {
      snapshot()
      step(dt)
      spare.current -= dt
      if (useGame.getState().status !== 'playing') {
        spare.current = 0
        break
      }
    }
    world.alpha = spare.current / dt
  })
  return null
}

export function CameraRig() {
  const canvas = useThree((s) => s.gl.domElement)

  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      const { fov, setFov } = useGame.getState()
      setFov(clampFov(fov + event.deltaY * CAMERA.zoomStep))
    }
    canvas.addEventListener('wheel', onWheel, { passive: true })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [canvas])

  useFrame(({ camera }) => {
    const x = drawX(world.player)
    const z = drawZ(world.player)
    const perspective = camera as PerspectiveCamera
    const { fov } = useGame.getState()
    if (perspective.fov !== fov) {
      perspective.fov = fov
      perspective.updateProjectionMatrix()
    }
    camera.position.set(x, CAMERA.height, z + CAMERA.distance)
    camera.lookAt(x, 0, z)

    const { reduceEffects, shake: shakes, status } = useGame.getState()
    const shake =
      reduceEffects || !shakes || status !== 'playing' ? 0 : world.shake * FEEL.shakeSize
    camera.position.x += (Math.random() - 0.5) * 2 * shake
    camera.position.y += (Math.random() - 0.5) * 2 * shake
  })
  return null
}

export function Sky() {
  useFrame(({ scene }) => {
    const now = new Color(STAGES[useGame.getState().stage].background)
    const t = world.transition
    if (t) {
      now.lerp(
        new Color(STAGES[t.from].background),
        1 - Math.min(1, (t.age * TRANSITION.speed) / 60),
      )
    }
    scene.background = now
    if (!scene.fog) {
      scene.fog = new Fog(now, FOG.near, FOG.far)
    }
    scene.fog.color.copy(now)
  })
  return null
}

export function ViewSync() {
  useFrame(({ camera, size }) => {
    view.camera = camera
    view.width = size.width
    view.height = size.height
  })
  return null
}
