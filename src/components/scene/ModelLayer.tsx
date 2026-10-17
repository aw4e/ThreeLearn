import { useMemo, useRef } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { BackSide, Color, NotEqualStencilFunc, Object3D, ReplaceStencilOp } from 'three'
import type { InstancedBufferAttribute, InstancedMesh } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { sfx } from '../../platform/audio'
import { CAMERA_TILT, FEEL } from '../../config/game'
import { flash } from '../../game/enemyfire'
import { drawX, drawZ, world } from '../../game/world'
import type { Body, GaitProfile, Look, ModelLayerProps } from '../../types'
import { ATTACK_PITCH, CASTS } from './casts'
import { DEFAULT_GAIT, GAITS } from './gaits'
import { buildModel, inView } from './modelGeometry'
import { lamp, modelPatch, shadowPatch } from './modelShaders'
import { FLASH, detailUrl } from './shared'
import { useTier } from '../../platform/quality'
import { InstanceColors } from './InstanceColors'

type Model = ReturnType<typeof buildModel>
type Fly = NonNullable<ModelLayerProps['fly']>
type GaitArray = InstancedBufferAttribute['array']

const LEAN = -CAMERA_TILT * 0.3
const TURN_RATE = 12
const TAU = Math.PI * 2
const STRIDE = 4

const dummy = new Object3D()
const tint = new Color()

function setBodyTint(b: Body) {
  if (b.color === FEEL.flashColor) {
    tint.copy(FLASH)
  } else {
    tint.setRGB(1, 1, 1)
  }
}

function reachesPlayer(b: Body) {
  return (
    Math.hypot(b.x - world.player.x, b.z - world.player.z) < b.radius + world.player.radius + 0.4
  )
}

function startAttack(b: Body) {
  sfx('swing')
  const toward = Math.atan2(world.player.z - b.z, world.player.x - b.x)
  b.cast = { kind: 'attack', angle: toward, age: 0 }
  flash(
    b.x + Math.cos(toward) * b.radius,
    b.z + Math.sin(toward) * b.radius,
    'slash',
    Math.max(0.7, b.radius * 1.3),
    toward,
  )
}

function poseFlying(
  b: Body,
  x: number,
  z: number,
  delta: number,
  fly: Fly,
  size: number,
  model: Model,
) {
  const l = (fly.look as ((body: Body) => Look) | undefined)?.(b)
  const flown = (b.radius * 2 * size * (l?.scale ?? 1) * (b.scale ?? 1)) / model.unit
  b.walk = (b.walk ?? 0) + delta * (fly.roll ?? fly.spin ?? 0)

  const facing = fly.scatter
    ? ((Math.sin(b.x * 12.9898 + b.z * 78.233) * 43758.5453) % 1) * TAU
    : -((b.angle ?? 0) + (fly.turn ?? 0))
  dummy.rotation.order = 'YXZ'
  dummy.rotation.set(
    (fly.pitch ?? 0) + (fly.roll ? b.walk : 0),
    facing + (fly.spin ? b.walk : 0),
    fly.tilt ?? 0,
  )
  const rest = fly.grounded
    ? fly.height - model.floor * flown + (l?.lift ?? 0)
    : fly.height + (l?.lift ?? 0) - model.mid * flown
  dummy.position.set(x + (l?.dx ?? 0), rest, z)
  dummy.scale.setScalar(flown)
  dummy.updateMatrix()
}

function updateGait(
  b: Body,
  x: number,
  z: number,
  delta: number,
  gait: GaitArray,
  slot: number,
  profile: GaitProfile,
) {
  const moved = b.fx === undefined ? 0 : Math.hypot(x - b.fx, z - (b.fz ?? z))
  b.fx = x
  b.fz = z
  const target = delta > 0 && moved / delta > 0.4 ? 1 : 0
  b.gait = (b.gait ?? 0) + (target - (b.gait ?? 0)) * Math.min(1, delta * 14)
  b.walk = (b.walk ?? 0) + (moved / (b.radius * STRIDE * profile.stride)) * TAU
  gait[slot] = b.walk
  gait[slot + 1] = b.gait * profile.swing
  gait[slot + 2] = -1
}

function poseWalking(
  b: Body,
  x: number,
  z: number,
  delta: number,
  size: number,
  model: Model,
  name: string,
  gait: GaitArray,
  slot: number,
  profile: GaitProfile,
) {
  const cast = b.cast && CASTS[b.cast.kind]
  if (b.cast && cast) {
    b.cast.age += delta
    if (b.cast.age >= cast.duration) {
      b.cast = undefined
    }
  }
  const acting = b.cast && cast ? b.cast : undefined
  const aim = acting && cast?.face ? acting.angle : (b.angle ?? Math.PI / 2)
  const look = b.look ?? aim
  const gap = ((((aim - look + Math.PI) % TAU) + TAU) % TAU) - Math.PI
  const heading = look + Math.max(-delta * TURN_RATE, Math.min(delta * TURN_RATE, gap))
  b.look = heading

  const stride = b.gait ?? 0
  const scale = (b.radius * 2 * size) / model.unit
  let bob = Math.abs(Math.sin(b.walk ?? 0)) * b.radius * 0.09 * profile.bob * stride
  let shoveX = 0
  let shoveZ = 0
  let pitch = 0
  let tall = 1 + 0.018 * Math.sin(world.time * 2.5 + x) * (1 - stride)
  let wide = 1
  if (acting && cast) {
    const t = acting.age / cast.duration
    const swing =
      acting.kind === 'attack' ? Math.sin(Math.PI * t) : t < 0.25 ? t / 0.25 : (1 - t) / 0.75
    gait[slot + 2] = cast.arms + Math.min(t, 0.98)
    const reach = (cast.lunge ?? 0) * swing * b.radius * 2
    shoveX = Math.cos(acting.angle) * reach
    shoveZ = Math.sin(acting.angle) * reach
    if (cast.hop) {
      bob += (t < 0.5 ? Math.sin(t * TAU) : 0) * cast.hop * b.radius * 2
    }
    if (acting.kind === 'attack') {
      pitch = (ATTACK_PITCH[name] ?? 0.12) * Math.sin(Math.PI * t)
    }
    const land = t >= 0.5 ? Math.sin((t - 0.5) * TAU) : 0
    tall = 1 - (cast.squash ?? 0) * land
    wide = 1 + (cast.squash ?? 0) * 0.5 * land
  }
  // a quick squash and recoil away from the player while the hit flash lasts
  const hit = 'flash' in b && typeof b.flash === 'number' ? Math.min(1, b.flash / FEEL.flash) : 0
  if (hit > 0) {
    const away = Math.atan2(z - world.player.z, x - world.player.x)
    shoveX += Math.cos(away) * hit * b.radius * 0.18
    shoveZ += Math.sin(away) * hit * b.radius * 0.18
    wide *= 1 + FEEL.hitSquash * hit
    tall *= 1 - FEEL.hitSquash * hit
  }
  dummy.rotation.order = 'XYZ'
  dummy.position.set(x + shoveX, bob - model.floor * scale, z + shoveZ)
  dummy.rotation.set(
    LEAN * profile.lean + pitch,
    Math.atan2(Math.cos(heading), Math.sin(heading)),
    profile.sway * Math.sin(b.walk ?? 0) * stride,
  )
  dummy.scale.set(scale * wide, scale * tall, scale * wide)
  dummy.updateMatrix()
}

export function ModelLayer({
  name,
  source,
  max,
  size = 1,
  fly,
  attacker,
  shadow,
  ghost,
}: ModelLayerProps) {
  const { lod } = useTier()
  const gltf = useLoader(GLTFLoader, detailUrl(name, lod))
  const model = useMemo(() => buildModel(gltf.scene), [gltf])
  const body = useRef<InstancedMesh>(null!)
  const shell = useRef<InstancedMesh>(null!)
  const shade = useRef<InstancedMesh>(null!)
  const gaitAttribute = useRef<InstancedBufferAttribute>(null!)
  const gait = useMemo(() => new Float32Array(max * 3), [max])
  const profile = GAITS[name] ?? DEFAULT_GAIT

  useFrame(({ camera }, delta) => {
    const bodies = source()
    const count = Math.min(bodies.length, max)
    body.current.count = shell.current.count = count
    if (shadow) {
      shade.current.count = count
      lamp.value.set(drawX(world.player), drawZ(world.player))
    }
    if (!count) {
      return
    }

    let seen = 0
    for (let i = 0; i < count; i++) {
      const b = bodies[i]
      const x = drawX(b)
      const z = drawZ(b)
      let slot = i

      if (fly) {
        if (!inView(camera, x, z, b.radius * 2 * size * (b.scale ?? 1) + 5)) {
          continue
        }
        poseFlying(b, x, z, delta, fly, size, model)
        slot = seen++
      } else {
        const gaitArray = gaitAttribute.current.array
        updateGait(b, x, z, delta, gaitArray, i * 3, profile)
        if (attacker && !b.cast && reachesPlayer(b)) {
          startAttack(b)
        }
        poseWalking(b, x, z, delta, size, model, name, gaitArray, i * 3, profile)
      }

      body.current.setMatrixAt(slot, dummy.matrix)
      shell.current.setMatrixAt(slot, dummy.matrix)
      if (fly && shadow) {
        shade.current.setMatrixAt(slot, dummy.matrix)
      }
      setBodyTint(b)
      body.current.setColorAt(slot, tint)
    }

    if (fly) {
      body.current.count = shell.current.count = seen
      if (shadow) {
        shade.current.count = seen
      }
    }
    body.current.instanceMatrix.needsUpdate = true
    shell.current.instanceMatrix.needsUpdate = true
    if (shadow) {
      shade.current.instanceMatrix.needsUpdate = true
    }
    if (body.current.instanceColor) {
      body.current.instanceColor.needsUpdate = true
    }
    gaitAttribute.current.needsUpdate = true
  })

  return (
    <>
      <instancedMesh ref={body} args={[model.geometry, undefined, max]} frustumCulled={false}>
        <InstanceColors count={max} />
        <meshLambertMaterial
          vertexColors
          toneMapped={false}
          onBeforeCompile={modelPatch(false, ghost)}
          customProgramCacheKey={() => (ghost ? 'model-ghost' : 'model')}
        />
      </instancedMesh>
      <instancedMesh ref={shell} args={[model.geometry, undefined, max]} frustumCulled={false}>
        <meshBasicMaterial
          color="#0a0608"
          side={BackSide}
          toneMapped={false}
          onBeforeCompile={modelPatch(true)}
          customProgramCacheKey={() => 'model-outline'}
        />
      </instancedMesh>
      {shadow && (
        <instancedMesh
          ref={shade}
          args={[model.geometry, undefined, max]}
          frustumCulled={false}
          renderOrder={-1}
        >
          <meshBasicMaterial
            color="#050a05"
            transparent
            opacity={0.34}
            depthWrite={false}
            toneMapped={false}
            stencilWrite
            stencilFunc={NotEqualStencilFunc}
            stencilRef={1}
            stencilZPass={ReplaceStencilOp}
            onBeforeCompile={shadowPatch}
            customProgramCacheKey={() => 'model-shadow'}
          />
        </instancedMesh>
      )}
      <primitive object={model.geometry}>
        <instancedBufferAttribute ref={gaitAttribute} attach="attributes-aGait" args={[gait, 3]} />
      </primitive>
    </>
  )
}
