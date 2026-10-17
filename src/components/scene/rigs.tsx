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
      world.hitstop = 0
      return
    }

    if (world.hitstop > 0) {
      world.hitstop = useGame.getState().reduceEffects ? 0 : world.hitstop - frame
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

const lead = { x: 0, z: 0, px: 0, pz: 0 }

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

  useFrame(({ camera, clock }, delta) => {
    const px = drawX(world.player)
    const pz = drawZ(world.player)
    // lean the view a little toward where the player is heading
    const step = Math.max(delta, 1e-3)
    const vx = (px - lead.px) / step
    const vz = (pz - lead.pz) / step
    lead.px = px
    lead.pz = pz
    const moving = Math.hypot(vx, vz) > 0.5 && Math.hypot(vx, vz) < 40
    const wantX = moving ? (vx / Math.hypot(vx, vz)) * FEEL.lead : 0
    const wantZ = moving ? (vz / Math.hypot(vx, vz)) * FEEL.lead : 0
    const catchUp = Math.min(1, delta * FEEL.leadRate)
    lead.x += (wantX - lead.x) * catchUp
    lead.z += (wantZ - lead.z) * catchUp
    const x = px + lead.x
    const z = pz + lead.z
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
    // smooth layered waves instead of a new random offset every frame, which only jitters
    const t = clock.elapsedTime
    camera.position.x += (Math.sin(t * 47.3) + Math.sin(t * 29.1 + 1.3)) * 0.5 * shake
    camera.position.y += (Math.sin(t * 41.7 + 2.1) + Math.sin(t * 23.3 + 0.4)) * 0.5 * shake
  })
  return null
}

const BACKGROUNDS = STAGES.map((stage) => new Color(stage.background))
const sky = new Color()

export function Sky() {
  useFrame(({ scene }) => {
    const now = sky.copy(BACKGROUNDS[useGame.getState().stage])
    const t = world.transition
    if (t) {
      now.lerp(BACKGROUNDS[t.from], 1 - Math.min(1, (t.age * TRANSITION.speed) / 60))
    }
    scene.background = now
    if (!scene.fog) {
      scene.fog = new Fog(now, FOG.near, FOG.far)
    }
    scene.fog.color.copy(now)
  })
  return null
}

// compiles every shader in the scene up front, so the first meteor or boss does not stall a frame
export function Warmup() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    gl.compile(scene, camera)
  }, [gl, scene, camera])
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
