import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, NormalBlending, Object3D } from 'three'
import type { InstancedMesh } from 'three'
import { CAMERA_TILT } from '../game/config'
import { drawnProps } from '../game/scenery'
import { useTier } from '../game/quality'
import { useGame } from '../game/store'
import { drawX, drawZ, world } from '../game/world'

// Life in the land itself: motes drifting through the air, mist rolling over the ground and
// flames that spit sparks. Everything is a pure function of the clock and the hero's place, so
// nothing is stored and nothing is left behind when the hero walks on.

// One kind of drifting thing. Counts are what is in view; the field around the hero is wider.
interface Drift {
  count: number
  colors: string[]
  size: [number, number]
  // Added to the colour to make it glow, or left plain to be drawn as solid matter
  glow?: boolean
  // Vertical speed, negative when it falls
  rise: number
  drift: [number, number]
  sway: number
  height: [number, number]
  // Flickers on and off like a firefly
  twinkle?: boolean
}

interface Mood {
  drifts: Drift[]
  mist?: { color: string; opacity: number; drift: [number, number] }
}

// One mood per stage, in the order of STAGES
const MOODS: Mood[] = [
  {
    drifts: [
      { count: 50, colors: ['#f6f27a', '#c8ff7a'], size: [0.26, 0.42], glow: true, rise: 0, drift: [0.15, 0.1], sway: 1.2, height: [0.4, 2.8], twinkle: true },
      { count: 26, colors: ['#e9f5a8', '#f3b6c8', '#d7e86a'], size: [0.14, 0.24], rise: -0.45, drift: [1.4, 0.5], sway: 1.4, height: [0, 7] },
    ],
  },
  {
    drifts: [{ count: 44, colors: ['#9a968a', '#7d7a70'], size: [0.06, 0.11], glow: true, rise: 0.04, drift: [0.25, 0.1], sway: 0.5, height: [0.3, 6] }],
  },
  {
    drifts: [{ count: 36, colors: ['#7fe8d8', '#a8ffd8', '#6ab8ff'], size: [0.4, 0.65], glow: true, rise: 0.28, drift: [0.2, 0.15], sway: 1.6, height: [0.3, 4.5], twinkle: true }],
    mist: { color: '#a8c8d0', opacity: 0.2, drift: [0.7, 0.2] },
  },
  {
    drifts: [{ count: 120, colors: ['#ffffff', '#e6f2ff'], size: [0.07, 0.15], rise: -1.3, drift: [-0.7, 0.2], sway: 0.9, height: [0, 9] }],
    mist: { color: '#ffffff', opacity: 0.08, drift: [1.1, 0.3] },
  },
  {
    drifts: [
      { count: 64, colors: ['#ff7a2a', '#ffb347', '#ff4a1a'], size: [0.14, 0.26], glow: true, rise: 1.1, drift: [0.5, 0.2], sway: 0.7, height: [0, 8] },
      { count: 34, colors: ['#3a3030', '#2a2424'], size: [0.09, 0.15], rise: -0.25, drift: [0.8, 0.3], sway: 0.9, height: [0, 7] },
    ],
  },
  {
    drifts: [{ count: 46, colors: ['#b6ff5a', '#7aff9a', '#dfff7a'], size: [0.22, 0.4], glow: true, rise: 0.05, drift: [0.1, 0.1], sway: 1.3, height: [0.3, 3], twinkle: true }],
    mist: { color: '#8fb080', opacity: 0.24, drift: [0.5, 0.15] },
  },
  {
    drifts: [
      { count: 52, colors: ['#c07aff', '#8a5aff', '#e0a8ff'], size: [0.18, 0.34], glow: true, rise: 0.6, drift: [0.2, 0.2], sway: 1, height: [0, 7], twinkle: true },
      { count: 20, colors: ['#ff8a3a', '#ffb347'], size: [0.08, 0.14], glow: true, rise: 0.9, drift: [0.3, 0.1], sway: 0.7, height: [0, 6] },
    ],
    mist: { color: '#8a6aa8', opacity: 0.1, drift: [0.6, 0.2] },
  },
]

// Flames and glowing things in the scenery, which throw light and sparks
interface Fire {
  color: string
  height: number
  glow: number
  sparks: number
}

const FIRES: Record<string, Fire> = {
  'prop-court-torch': { color: '#ffb347', height: 1.55, glow: 2.4, sparks: 3 },
  'prop-ember-brazier': { color: '#ff7a2a', height: 0.95, glow: 2.8, sparks: 3 },
  'prop-keep-brazier': { color: '#ff9a4a', height: 0.95, glow: 2.8, sparks: 3 },
  'prop-grave-lantern': { color: '#b8ffd8', height: 1.25, glow: 2.2, sparks: 1 },
  'prop-snow-crystal': { color: '#9fe8ff', height: 1.0, glow: 2.2, sparks: 1 },
  'prop-ember-lavarock': { color: '#ff5a1a', height: 0.35, glow: 2.4, sparks: 2 },
  'prop-swamp-mushroom': { color: '#9aff8a', height: 0.4, glow: 1.8, sparks: 1 },
}
const MAX_FIRES = 48
const MAX_SPARKS = 3

const FIELD = 36
const MIST_FIELD = 70
const TAU = Math.PI * 2

// Integer-free hash to [0, 1) for a mote and one of its traits
const rand = (i: number, k: number) => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return s - Math.floor(s)
}
const wrap = (v: number, size: number) => v - size * Math.floor(v / size)
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

let soft: CanvasTexture | undefined
function softTexture() {
  if (soft) return soft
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

const dummy = new Object3D()
const tint = new Color()

function Motes({ spec, still, share }: { spec: Drift; still: boolean; share: number }) {
  const mesh = useRef<InstancedMesh>(null!)
  const texture = useMemo(() => softTexture(), [])
  const n = still ? Math.ceil(spec.count / 2) : spec.count
  const total = Math.round(n * 2.2)

  useLayoutEffect(() => {
    for (let i = 0; i < total; i++) {
      tint.set(spec.colors[Math.floor(rand(i, 9) * spec.colors.length)])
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
      const x = wrap(rand(i, 1) * FIELD + spec.drift[0] * t - px, FIELD) - FIELD / 2 + px
      const z = wrap(rand(i, 2) * FIELD + spec.drift[1] * t - pz, FIELD) - FIELD / 2 + pz
      const climb = wrap(rand(i, 4) * span + spec.rise * t, span)
      const y = lo - 1 + climb
      const sway = Math.sin(t * (0.6 + rand(i, 5)) + phase) * spec.sway * 0.5
      const size = spec.size[0] + (spec.size[1] - spec.size[0]) * rand(i, 6)
      // Small near the edge of the field and at the ends of its climb, so nothing pops
      let env = smooth(0, 1.2, climb) * smooth(span, span - 1.2, climb)
      env *= 1 - smooth(FIELD / 2 - 5, FIELD / 2, Math.hypot(x - px, z - pz))
      if (spec.twinkle) env *= Math.max(0, Math.sin(t * (1.1 + rand(i, 7) * 1.6) + phase) * 0.7 + 0.45)
      dummy.position.set(x + sway, Math.max(0.05, y + (spec.rise === 0 ? Math.sin(t * 0.8 + phase) * 0.3 : 0)), z + Math.cos(t * 0.5 + phase) * spec.sway * 0.3)
      dummy.rotation.set(-CAMERA_TILT, 0, spec.rise < 0 ? t * (0.6 + rand(i, 8)) : 0)
      dummy.scale.setScalar(size * env)
      dummy.updateMatrix()
      mesh.current.setMatrixAt(i, dummy.matrix)
    }
    mesh.current.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, total]} frustumCulled={false}>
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

// Wide soft patches of low mist sliding over the ground
function Mist({ color, opacity, drift }: NonNullable<Mood['mist']>) {
  const mesh = useRef<InstancedMesh>(null!)
  const texture = useMemo(() => softTexture(), [])
  const total = 12

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const px = drawX(world.player)
    const pz = drawZ(world.player)
    for (let i = 0; i < total; i++) {
      const x = wrap(rand(i, 1) * MIST_FIELD + drift[0] * t - px, MIST_FIELD) - MIST_FIELD / 2 + px
      const z = wrap(rand(i, 2) * MIST_FIELD + drift[1] * t - pz, MIST_FIELD) - MIST_FIELD / 2 + pz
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
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={texture} color={color} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </instancedMesh>
  )
}

// A glow that flickers over every flame and glowing stone in view, with sparks climbing off it
function Fires() {
  const mesh = useRef<InstancedMesh>(null!)
  const texture = useMemo(() => softTexture(), [])
  const total = MAX_FIRES * (1 + MAX_SPARKS)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    let count = 0
    let fires = 0
    for (const prop of drawnProps()) {
      const fire = FIRES[prop.color ?? '']
      if (!fire || fires >= MAX_FIRES) continue
      fires++
      const size = prop.radius * (prop.scale ?? 1)
      const seed = prop.x * 1.7 + prop.z * 3.1
      const flicker = 0.82 + 0.12 * Math.sin(t * 13 + seed) + 0.08 * Math.sin(t * 31 + seed * 2)
      const y = fire.height * size
      tint.set(fire.color).multiplyScalar(0.55 * flicker)
      dummy.position.set(prop.x, y, prop.z + 0.1)
      dummy.rotation.set(-CAMERA_TILT, 0, 0)
      dummy.scale.setScalar(fire.glow * size * flicker * (prop.scale ?? 1))
      dummy.updateMatrix()
      mesh.current.setMatrixAt(count, dummy.matrix)
      mesh.current.setColorAt(count++, tint)
      for (let s = 0; s < fire.sparks; s++) {
        const life = wrap(t * (0.5 + s * 0.13) + rand(fire.sparks * 7 + s, seed), 1)
        const sway = Math.sin(life * 9 + s * 2 + seed) * 0.25 * size
        tint.set(fire.color).multiplyScalar(1.4 * (1 - life))
        dummy.position.set(prop.x + sway, y + life * 1.8 * size, prop.z + 0.1)
        dummy.scale.setScalar(0.11 * size * (1 - life * 0.6))
        dummy.updateMatrix()
        mesh.current.setMatrixAt(count, dummy.matrix)
        mesh.current.setColorAt(count++, tint)
      }
    }
    mesh.current.count = count
    mesh.current.instanceMatrix.needsUpdate = true
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, total]} frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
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
