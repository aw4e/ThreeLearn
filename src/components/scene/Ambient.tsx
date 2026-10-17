import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, NormalBlending, Object3D } from 'three'
import type { InstancedMesh } from 'three'
import { CAMERA_TILT } from '../../config/game'
import { drawnProps } from '../../game/scenery'
import { useTier } from '../../platform/quality'
import { useGame } from '../../game/store'
import { drawX, drawZ, world } from '../../game/world'
import type { AmbientDrift, AmbientMood } from '../../types'
import { FIRES, MOODS } from './ambientData'
import { InstanceColors } from './InstanceColors'
import { colorOf } from './shared'

const MAX_FIRES = 48
const MAX_SPARKS = 3

const FIELD = 36
const MIST_FIELD = 70
const TAU = Math.PI * 2

const rand = (i: number, k: number) => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return s - Math.floor(s)
}
const wrap = (v: number, size: number) => v - size * Math.floor(v / size)
const drifted = (i: number, k: number, field: number, speed: number, t: number, center: number) =>
  wrap(rand(i, k) * field + speed * t - center, field) - field / 2 + center
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

let soft: CanvasTexture | undefined
function softTexture() {
  if (soft) {
    return soft
  }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const c = canvas.getContext('2d')!
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(255,255,255,0.55)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g
  c.fillRect(0, 0, 64, 64)
  return (soft = new CanvasTexture(canvas))
}

const useSoftTexture = () => useMemo(() => softTexture(), [])

const dummy = new Object3D()
const tint = new Color()

function Motes({ spec, still, share }: { spec: AmbientDrift; still: boolean; share: number }) {
  const mesh = useRef<InstancedMesh>(null!)
  const texture = useSoftTexture()
  const n = still ? Math.ceil(spec.count / 2) : spec.count
  const total = Math.round(n * 2.2)

  useLayoutEffect(() => {
    for (let i = 0; i < total; i++) {
      tint.copy(colorOf(spec.colors[Math.floor(rand(i, 9) * spec.colors.length)]))
      mesh.current.setColorAt(i, tint)
    }
    mesh.current.instanceColor!.needsUpdate = true
  }, [spec, total])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const px = drawX(world.player)
    const pz = drawZ(world.player)
    const [lo, hi] = spec.height
    const span = hi - lo + 2
    const shown = Math.ceil(total * share)
    mesh.current.count = shown
    for (let i = 0; i < shown; i++) {
      const phase = rand(i, 3) * TAU
      const x = drifted(i, 1, FIELD, spec.drift[0], t, px)
      const z = drifted(i, 2, FIELD, spec.drift[1], t, pz)
      const climb = wrap(rand(i, 4) * span + spec.rise * t, span)
      const y = lo - 1 + climb
      const sway = Math.sin(t * (0.6 + rand(i, 5)) + phase) * spec.sway * 0.5
      const size = spec.size[0] + (spec.size[1] - spec.size[0]) * rand(i, 6)

      let env = smooth(0, 1.2, climb) * smooth(span, span - 1.2, climb)
      env *= 1 - smooth(FIELD / 2 - 5, FIELD / 2, Math.hypot(x - px, z - pz))
      if (spec.twinkle) {
        env *= Math.max(0, Math.sin(t * (1.1 + rand(i, 7) * 1.6) + phase) * 0.7 + 0.45)
      }
      dummy.position.set(
        x + sway,
        Math.max(0.05, y + (spec.rise === 0 ? Math.sin(t * 0.8 + phase) * 0.3 : 0)),
        z + Math.cos(t * 0.5 + phase) * spec.sway * 0.3,
      )
      dummy.rotation.set(-CAMERA_TILT, 0, spec.rise < 0 ? t * (0.6 + rand(i, 8)) : 0)
      dummy.scale.setScalar(size * env)
      dummy.updateMatrix()
      mesh.current.setMatrixAt(i, dummy.matrix)
    }
    mesh.current.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, total]} frustumCulled={false}>
      <InstanceColors count={total} />
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        map={texture}
        transparent
        depthWrite={false}
        side={DoubleSide}
        blending={spec.glow ? AdditiveBlending : NormalBlending}
        toneMapped={false}
      />
    </instancedMesh>
  )
}

function Mist({ color, opacity, drift }: NonNullable<AmbientMood['mist']>) {
  const mesh = useRef<InstancedMesh>(null!)
  const texture = useSoftTexture()
  const total = 12

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const px = drawX(world.player)
    const pz = drawZ(world.player)
    for (let i = 0; i < total; i++) {
      const x = drifted(i, 1, MIST_FIELD, drift[0], t, px)
      const z = drifted(i, 2, MIST_FIELD, drift[1], t, pz)
      const edge = 1 - smooth(MIST_FIELD / 2 - 12, MIST_FIELD / 2, Math.hypot(x - px, z - pz))
      dummy.position.set(x, 0.18 + rand(i, 3) * 0.2, z)
      dummy.rotation.set(-Math.PI / 2, 0, rand(i, 4) * TAU)
      dummy.scale.setScalar((9 + rand(i, 5) * 8) * (0.85 + 0.15 * Math.sin(t * 0.3 + i)) * edge)
      dummy.updateMatrix()
      mesh.current.setMatrixAt(i, dummy.matrix)
    }
    mesh.current.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, total]} frustumCulled={false}>
      <InstanceColors count={total} />
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        map={texture}
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
        toneMapped={false}
      />
    </instancedMesh>
  )
}

function Fires() {
  const mesh = useRef<InstancedMesh>(null!)
  const texture = useSoftTexture()
  const total = MAX_FIRES * (1 + MAX_SPARKS)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    let count = 0
    let fires = 0
    for (const prop of drawnProps()) {
      const fire = FIRES[prop.color ?? '']
      if (!fire || fires >= MAX_FIRES) {
        continue
      }
      fires++
      const size = prop.radius * (prop.scale ?? 1)
      const seed = prop.x * 1.7 + prop.z * 3.1
      const flicker = 0.82 + 0.12 * Math.sin(t * 13 + seed) + 0.08 * Math.sin(t * 31 + seed * 2)
      const y = fire.height * size
      tint.copy(colorOf(fire.color)).multiplyScalar(0.55 * flicker)
      dummy.position.set(prop.x, y, prop.z + 0.1)
      dummy.rotation.set(-CAMERA_TILT, 0, 0)
      dummy.scale.setScalar(fire.glow * size * flicker * (prop.scale ?? 1))
      dummy.updateMatrix()
      mesh.current.setMatrixAt(count, dummy.matrix)
      mesh.current.setColorAt(count++, tint)
      for (let s = 0; s < fire.sparks; s++) {
        const life = wrap(t * (0.5 + s * 0.13) + rand(fire.sparks * 7 + s, seed), 1)
        const sway = Math.sin(life * 9 + s * 2 + seed) * 0.25 * size
        tint.copy(colorOf(fire.color)).multiplyScalar(1.4 * (1 - life))
        dummy.position.set(prop.x + sway, y + life * 1.8 * size, prop.z + 0.1)
        dummy.scale.setScalar(0.11 * size * (1 - life * 0.6))
        dummy.updateMatrix()
        mesh.current.setMatrixAt(count, dummy.matrix)
        mesh.current.setColorAt(count++, tint)
      }
    }
    mesh.current.count = count
    mesh.current.instanceMatrix.needsUpdate = true
    if (mesh.current.instanceColor) {
      mesh.current.instanceColor.needsUpdate = true
    }
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, total]} frustumCulled={false}>
      <InstanceColors count={total} />
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        map={texture}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        toneMapped={false}
      />
    </instancedMesh>
  )
}

export function Ambient() {
  const stage = useGame((s) => s.stage)
  const still = useGame((s) => s.reduceEffects)
  const tier = useTier()
  const mood = MOODS[stage] ?? MOODS[0]
  return (
    <>
      {mood.drifts.map((spec, i) => (
        <Motes key={`${stage}-${i}`} spec={spec} still={still} share={tier.ambient} />
      ))}
      {mood.mist && !still && tier.mist && <Mist key={`mist-${stage}`} {...mood.mist} />}
      <Fires />
    </>
  )
}
