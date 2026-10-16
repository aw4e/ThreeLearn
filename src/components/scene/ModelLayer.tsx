import { useMemo, useRef } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { BackSide, NotEqualStencilFunc, ReplaceStencilOp, BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, Frustum, Matrix4, Mesh, Object3D, Sphere, Vector2 } from 'three'
import type { Camera, InstancedBufferAttribute, InstancedMesh, MeshStandardMaterial, WebGLProgramParametersWithUniforms } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { sfx } from '../game/audio'
import { CAMERA_TILT, FEEL } from '../game/config'
import { flash } from '../game/enemyfire'
import { drawX, drawZ, world } from '../game/world'
import type { Body } from '../game/utils'
import type { Look } from './EntityLayer'

interface ModelLayerProps {
  name: string
  // Casts a shadow shaped like the model, laid on the ground away from the light
  shadow?: boolean
  // Drawn in grey, for what has died
  ghost?: boolean
  source: () => Body[]
  max: number
  // Drawn size relative to the body, the same scale a sprite of this body would get
  size?: number
  // Swings its weapon at the player when close enough
  attacker?: boolean
  // Draws flying things like bolts and swords instead of walkers: held at a height, pointing
  // along their angle, with no lean and no stride. Models lie along +x.
  fly?: {
    height: number
    // Stands on the ground instead of floating at its height, and turns by where it stands
    grounded?: boolean
    scatter?: boolean
    // Turn about the upright axis, per second
    spin?: number
    // Added to the angle, in radians
    turn?: number
    // Turn about its own length, from the start and per second
    pitch?: number
    // Turn about the axis pointing at the camera, to point something down
    tilt?: number
    roll?: number
    look?: (body: never) => Look
  }
}

// Models lean back a little, so the camera sees more of their front than their top
const LEAN = -CAMERA_TILT * 0.3
const TURN_RATE = 12
const TAU = Math.PI * 2
// How far a limb swings, and how many full strides a world unit of walking takes
const SWING = 0.95
// How far a knee bends while its leg swings forward
const KNEE = 1.3
// One full stride covers this many body radii, so big bodies take long steps and never skate
const STRIDE = 4
// How high a leg is picked up for each step, in model units
const LIFT = 0.22
// Thickness of the dark outline, in model units
const OUTLINE = 0.035
// How a body acts out a weapon: where it faces, a thrust along the aim, a hop and a squash on landing
// arms is how the arms move: 0 raised and slammed down, 1 thrust forward, 2 lifted high to cast
const CASTS: Record<string, { duration: number; face: boolean; arms: number; lunge?: number; hop?: number; squash?: number }> = {
  pulse: { duration: 0.35, face: true, arms: 1, lunge: -0.15 },
  orb: { duration: 0.5, face: true, arms: 1, lunge: 0.2, squash: 0.15 },
  slash: { duration: 0.4, face: true, arms: 0, lunge: 0.5 },
  bash: { duration: 0.45, face: true, arms: 0, lunge: 0.7, squash: 0.1 },
  chain: { duration: 0.4, face: true, arms: 1, lunge: -0.1 },
  frost: { duration: 0.55, face: false, arms: 1, hop: 0.5, squash: 0.2 },
  banner: { duration: 0.55, face: false, arms: 0, hop: 0.3, squash: 0.25 },
  trap: { duration: 0.4, face: false, arms: 0, hop: 0.15 },
  ricochet: { duration: 0.35, face: true, arms: 1, lunge: -0.1 },
  swordthrow: { duration: 0.4, face: true, arms: 0, lunge: 0.3 },
  arrow: { duration: 0.3, face: true, arms: 1, lunge: -0.1 },
  barrage: { duration: 0.45, face: true, arms: 1, hop: 0.15 },
  poison: { duration: 0.5, face: true, arms: 2, hop: 0.3, squash: 0.1 },
  rain: { duration: 0.6, face: true, arms: 2, hop: 0.4, squash: 0.12 },
  wave: { duration: 0.55, face: false, arms: 2, hop: 0.6, squash: 0.3 },
  pool: { duration: 0.5, face: true, arms: 1, hop: 0.3, squash: 0.1 },
  meteor: { duration: 0.7, face: true, arms: 1, hop: 0.5, squash: 0.15 },
  // A swing at the player: the arms go up, come down hard and the whole body lunges
  attack: { duration: 0.85, face: true, arms: 0, lunge: 0.45 },
}
// Creatures without arms attack with the whole body: how far they pitch forward at the peak of a
// swing, negative to rear back instead
const ATTACK_PITCH: Record<string, number> = {
  bull: 0.7, bat: 0.6, swarmer: 0.5, 'boss-lich': -0.35, wolf: 0.6, frostwolf: 0.6, slime: 0.5, frog: 0.6,
  wisp: 0.4, wraith: -0.3, whelp: 0.5, 'boss-dragon': 0.4,
}
const FLASH = new Color(2.5, 2.5, 2.5)
const dummy = new Object3D()
const tint = new Color()

const modelUrl = (name: string) => `${import.meta.env.BASE_URL}models/${name}.glb`

// Limbs are exported with names like knee|p|44|22|7: which way they swing, the height they turn
// about and the height they bend at, if they bend, in hundredths
const SWING_NAME = /^(swing|knee|hold|aim|wield)\|([pm])\|(\d+)\|(\d+)\|(-?\d+)\|/

// Folds every part of a model into one mesh. Each vertex keeps its color, how much it glows
// and the limb swing it belongs to, so a whole crowd draws in a single call.
function build(root: Object3D) {
  root.updateMatrixWorld(true)
  const parts: BufferGeometry[] = []
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return
    const material = node.material as MeshStandardMaterial
    const geometry = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone()
    geometry.applyMatrix4(node.matrixWorld)
    const n = geometry.getAttribute('position').count
    const glows = material.emissive.r + material.emissive.g + material.emissive.b > 0.01
    const color = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) material.color.toArray(color, i * 3)
    const limb = SWING_NAME.exec(node.name)
    const swing = new Float32Array(n * 4)
    if (limb) {
      for (let i = 0; i < n; i++) {
        // A held weapon keeps its arm mostly steady, so it only swings a third as far
        swing[i * 4] = (limb[2] === 'p' ? 1 : -1) * (limb[1] === 'hold' ? 0.3 : limb[1] === 'aim' ? 0.05 : limb[1] === 'wield' ? 0.07 : 1)
        swing[i * 4 + 1] = Number(limb[3]) / 100
        swing[i * 4 + 2] = Number(limb[4]) / 100
        // Blender's y runs opposite to the model's depth
        swing[i * 4 + 3] = -Number(limb[5]) / 100
      }
    }
    const kept = new BufferGeometry()
    kept.setAttribute('position', geometry.getAttribute('position'))
    kept.setAttribute('normal', geometry.getAttribute('normal'))
    kept.setAttribute('color', new BufferAttribute(color, 3))
    kept.setAttribute('aSwing', new BufferAttribute(swing, 4))
    kept.setAttribute('aGlow', new Float32BufferAttribute(new Array(n).fill(glows ? Math.min(material.emissiveIntensity, 1.5) : 0), 1))
    parts.push(kept)
  })
  const geometry = mergeGeometries(parts, false)
  geometry.computeBoundingBox()
  const box = geometry.boundingBox!
  // A sprite of this model sat in a square just larger than its biggest side
  const unit = Math.max(box.max.x - box.min.x, box.max.y - box.min.y) * 1.12
  return { geometry, unit, floor: box.min.y, mid: (box.min.y + box.max.y) / 2 }
}

// Scattered props and pickups reach well past the screen, so only what the camera can see is sent
// to the GPU. The frustum is rebuilt once per frame and shared by every layer.
const frustum = new Frustum()
const projection = new Matrix4()
const ball = new Sphere()
let frustumFrame = -1

function inView(camera: Camera, x: number, z: number, radius: number) {
  if (frustumFrame !== world.frame) {
    frustumFrame = world.frame
    camera.updateMatrixWorld()
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(projection)
  }
  ball.center.set(x, 0.5, z)
  ball.radius = radius
  return frustum.intersectsSphere(ball)
}

// Where the light is: a lantern the hero carries, so every shadow stretches away from the hero
// and swings round as the hero walks past
const lamp = { value: new Vector2() }

// The shadow is the model itself, squashed onto the ground. Far from the hero it leans the way the
// sun at (-6, 10, 5) would cast it; near the hero it points straight away from the hero, and the
// further the prop stands the longer its shadow grows.
function shadowPatch(shader: WebGLProgramParametersWithUniforms) {
  shader.uniforms.uLamp = lamp
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', ['#include <common>', 'uniform vec2 uLamp;'].join('\n'))
    .replace(
      '#include <project_vertex>',
      [
        'vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);',
        'vec2 base = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;',
        'vec2 away = base - uLamp;',
        'float gap = length(away);',
        'vec2 lean = away / max(gap, 0.001) * (0.35 + min(gap, 14.0) * 0.05);',
        'lean = mix(vec2(0.6, -0.5), lean, smoothstep(0.5, 3.0, gap) * (1.0 - smoothstep(18.0, 34.0, gap) * 0.7));',
        'wp.xz += wp.y * lean;',
        'wp.y = 0.03;',
        'vec4 mvPosition = viewMatrix * wp;',
        'gl_Position = projectionMatrix * mvPosition;',
      ].join('\n'),
    )
}

// Draws every body as a lit 3D model that turns smoothly towards where it walks and
// swings its limbs while it moves. A dark shell around it gives the outline.
export function ModelLayer({ name, source, max, size = 1, fly, attacker, shadow, ghost }: ModelLayerProps) {
  const gltf = useLoader(GLTFLoader, modelUrl(name))
  const model = useMemo(() => build(gltf.scene), [gltf])
  const body = useRef<InstancedMesh>(null!)
  const shell = useRef<InstancedMesh>(null!)
  const shade = useRef<InstancedMesh>(null!)
  const gaitAttribute = useRef<InstancedBufferAttribute>(null!)
  const gait = useMemo(() => new Float32Array(max * 3), [max])

  const patch = useMemo(
    () => (outline: boolean, grey = false) => (shader: WebGLProgramParametersWithUniforms) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          [
            '#include <common>',
            'attribute vec4 aSwing;',
            'vec3 turnX(vec3 p, float pivot, float depth, float a) {',
            '  float up = p.y - pivot;',
            '  float along = p.z - depth;',
            '  return vec3(p.x, pivot + up * cos(a) - along * sin(a), depth + up * sin(a) + along * cos(a));',
            '}',
            'attribute float aGlow;',
            'attribute vec3 aGait;',
            outline ? '' : 'varying float vGlow;',
          ].join('\n'),
        )
        .replace(
          '#include <begin_vertex>',
          [
            'vec3 transformed = vec3(position);',
            // Something carried upright, like a bow, moves with the hand and never turns
            'bool carried = abs(aSwing.x) <= 0.1 && aSwing.x != 0.0;',
            'float arm = carried ? sign(aSwing.x) : aSwing.x;',
            `float swung = arm * sin(aGait.x) * aGait.y * ${SWING.toFixed(2)};`,
            // Arms raise, slam down and settle while a swing plays
            'if (aSwing.y >= 0.8 && aGait.z >= 0.0) {',
            '  float mode = floor(aGait.z);',
            '  float t = aGait.z - mode;',
            '  if (mode < 0.5) swung = -2.5 * smoothstep(0.0, 0.45, t) + 2.2 * smoothstep(0.45, 0.6, t) + 0.3 * smoothstep(0.6, 1.0, t);',
            // A thrust straight ahead
            '  else if (mode < 1.5) swung = -1.1 * smoothstep(0.0, 0.3, t) * (1.0 - smoothstep(0.6, 1.0, t));',
            // Both arms lifted high and let down
            '  else swung = -2.7 * sin(3.14159 * t);',
            '}',
            'if (aSwing.x != 0.0) {',
            // A lower leg first bends at the knee while its leg swings forward
            '  if (aSwing.z > 0.0) {',
            `    float flex = max(0.0, -aSwing.x * cos(aGait.x)) * aGait.y * ${KNEE.toFixed(2)};`,
            '    transformed = turnX(transformed, aSwing.z, aSwing.w, flex);',
            '  }',
            '  if (carried) {',
            // The hand sits about half a unit below the shoulder; the bow goes where the hand goes
            '    vec3 hand = vec3(0.0, aSwing.y - 0.45, aSwing.w);',
            // A staff keeps its lean at rest and is pointed forward, towards the target, while casting
            '    if (abs(aSwing.x) > 0.06) {',
            '      float aimed = aGait.z >= 0.0 ? clamp(-swung * 0.9, 0.0, 1.1) : 0.0;',
            '      transformed = turnX(transformed, hand.y, hand.z, aimed);',
            '      transformed += turnX(hand, aSwing.y, aSwing.w, swung) - hand;',
            '    } else {',
            // At rest the bow hangs down from the hand; casting lifts it upright as the arm reaches out
            '    float raised = aGait.z >= 0.0 ? sin(3.14159 * (aGait.z - floor(aGait.z))) : 0.0;',
            '    transformed = turnX(transformed, hand.y, hand.z, 1.25 * (1.0 - raised));',
            '    transformed += turnX(hand, aSwing.y, aSwing.w, swung) - hand;',
            '    }',
            '  } else {',
            '    transformed = turnX(transformed, aSwing.y, aSwing.w, swung);',
            '  }',
            // A leg is picked up while it swings forward and put down again, so a step reads from the front too
            `  if (aSwing.y < 0.5) transformed.y += max(0.0, -aSwing.x * cos(aGait.x)) * aGait.y * ${LIFT.toFixed(2)};`,
            '}',
            outline ? `transformed += normalize(normal) * ${OUTLINE.toFixed(3)};` : 'vGlow = aGlow;',
          ].join('\n'),
        )
      if (!outline) {
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', ['#include <common>', 'varying float vGlow;'].join('\n'))
          // What has died is drawn in grey
          .replace(
            '#include <color_fragment>',
            grey ? '#include <color_fragment>\ndiffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))) * 0.85 + vec3(0.04);' : '#include <color_fragment>',
          )
          .replace(
            'vec3 totalEmissiveRadiance = emissive;',
            'vec3 totalEmissiveRadiance = emissive + vColor.rgb * vGlow;',
          )
      }
    },
    [],
  )

  useFrame(({ camera }, delta) => {
    const bodies = source()
    const count = Math.min(bodies.length, max)
    body.current.count = shell.current.count = count
    if (shadow) {
      shade.current.count = count
      lamp.value.set(drawX(world.player), drawZ(world.player))
    }
    if (!count) return

    // Bodies that fly are packed down to the ones in view, the rest keep their own slot
    let seen = 0
    for (let i = 0; i < count; i++) {
      const b = bodies[i]
      const x = drawX(b)
      const z = drawZ(b)

      if (fly) {
        // The margin covers a shadow leaning in from outside the frame
        if (!inView(camera, x, z, b.radius * 2 * size * (b.scale ?? 1) + 5)) continue
        const l = (fly.look as ((body: Body) => Look) | undefined)?.(b)
        const flown = (b.radius * 2 * size * (l?.scale ?? 1) * (b.scale ?? 1)) / model.unit
        b.walk = (b.walk ?? 0) + delta * (fly.roll ?? fly.spin ?? 0)
        // Things that stand around are each turned a different way
        const facing = fly.scatter ? ((Math.sin(b.x * 12.9898 + b.z * 78.233) * 43758.5453) % 1) * TAU : -((b.angle ?? 0) + (fly.turn ?? 0))
        dummy.rotation.order = 'YXZ'
        dummy.rotation.set((fly.pitch ?? 0) + (fly.roll ? b.walk : 0), facing + (fly.spin ? b.walk : 0), fly.tilt ?? 0)
        const rest = fly.grounded ? fly.height - model.floor * flown + (l?.lift ?? 0) : fly.height + (l?.lift ?? 0) - model.mid * flown
        dummy.position.set(x + (l?.dx ?? 0), rest, z)
        dummy.scale.setScalar(flown)
        dummy.updateMatrix()
        body.current.setMatrixAt(seen, dummy.matrix)
        shell.current.setMatrixAt(seen, dummy.matrix)
        if (shadow) shade.current.setMatrixAt(seen, dummy.matrix)
        if (b.color === FEEL.flashColor) tint.copy(FLASH)
        else tint.set('white')
        body.current.setColorAt(seen++, tint)
        continue
      }
      dummy.rotation.order = 'XYZ'

      // Walking: the stride follows the ground covered, and fades out when standing still
      const moved = b.fx === undefined ? 0 : Math.hypot(x - b.fx, z - (b.fz ?? z))
      b.fx = x
      b.fz = z
      const target = delta > 0 && moved / delta > 0.4 ? 1 : 0
      b.gait = (b.gait ?? 0) + (target - (b.gait ?? 0)) * Math.min(1, delta * 14)
      b.walk = (b.walk ?? 0) + (moved / (b.radius * STRIDE)) * TAU
      gaitAttribute.current.array[i * 3] = b.walk
      gaitAttribute.current.array[i * 3 + 1] = b.gait
      gaitAttribute.current.array[i * 3 + 2] = -1
      if (attacker && !b.cast && Math.hypot(b.x - world.player.x, b.z - world.player.z) < b.radius + world.player.radius + 0.4) {
        sfx('swing')
        const toward = Math.atan2(world.player.z - b.z, world.player.x - b.x)
        b.cast = { kind: 'attack', angle: toward, age: 0 }
        flash(b.x + Math.cos(toward) * b.radius, b.z + Math.sin(toward) * b.radius, 'slash', Math.max(0.7, b.radius * 1.3), toward)
      }

      // Turn a little each frame, so reversing sweeps through every direction in between
      const cast = b.cast && CASTS[b.cast.kind]
      if (b.cast && cast) {
        b.cast.age += delta
        if (b.cast.age >= cast.duration) b.cast = undefined
      }
      const acting = b.cast && cast ? b.cast : undefined
      const aim = acting && cast?.face ? acting.angle : (b.angle ?? Math.PI / 2)
      const look = b.look ?? aim
      const gap = ((((aim - look + Math.PI) % TAU) + TAU) % TAU) - Math.PI
      const heading = look + Math.max(-delta * TURN_RATE, Math.min(delta * TURN_RATE, gap))
      b.look = heading

      const scale = (b.radius * 2 * size) / model.unit
      let bob = Math.abs(Math.sin(b.walk)) * b.radius * 0.09 * b.gait
      let shoveX = 0
      let shoveZ = 0
      // Standing still it breathes a little, so it never looks like a statue
      let pitch = 0
      let tall = 1 + 0.018 * Math.sin(world.time * 2.5 + x) * (1 - b.gait)
      let wide = 1
      if (acting && cast) {
        const t = acting.age / cast.duration
        // Quick out, slow back
        const swing = acting.kind === 'attack' ? Math.sin(Math.PI * t) : t < 0.25 ? t / 0.25 : (1 - t) / 0.75
        gaitAttribute.current.array[i * 3 + 2] = cast.arms + Math.min(t, 0.98)
        const reach = (cast.lunge ?? 0) * swing * b.radius * 2
        shoveX = Math.cos(acting.angle) * reach
        shoveZ = Math.sin(acting.angle) * reach
        if (cast.hop) bob += (t < 0.5 ? Math.sin(t * TAU) : 0) * cast.hop * b.radius * 2
        if (acting.kind === 'attack') pitch = (ATTACK_PITCH[name] ?? 0.12) * Math.sin(Math.PI * t)
        const land = t >= 0.5 ? Math.sin((t - 0.5) * TAU) : 0
        tall = 1 - (cast.squash ?? 0) * land
        wide = 1 + (cast.squash ?? 0) * 0.5 * land
      }
      dummy.position.set(x + shoveX, bob - model.floor * scale, z + shoveZ)
      // The model faces +z, which is towards the camera
      dummy.rotation.set(LEAN + pitch, Math.atan2(Math.cos(heading), Math.sin(heading)), 0)
      dummy.scale.set(scale * wide, scale * tall, scale * wide)
      dummy.updateMatrix()
      body.current.setMatrixAt(i, dummy.matrix)
      shell.current.setMatrixAt(i, dummy.matrix)
      if (b.color === FEEL.flashColor) tint.copy(FLASH)
      else tint.set('white')
      body.current.setColorAt(i, tint)
    }

    if (fly) {
      body.current.count = shell.current.count = seen
      if (shadow) shade.current.count = seen
    }
    body.current.instanceMatrix.needsUpdate = true
    shell.current.instanceMatrix.needsUpdate = true
    if (shadow) shade.current.instanceMatrix.needsUpdate = true
    body.current.instanceColor!.needsUpdate = true
    gaitAttribute.current.needsUpdate = true
  })

  return (
    <>
      <instancedMesh ref={body} args={[model.geometry, undefined, max]} frustumCulled={false}>
        <meshLambertMaterial
          vertexColors
          toneMapped={false}
          onBeforeCompile={patch(false, ghost)}
          customProgramCacheKey={() => (ghost ? 'model-ghost' : 'model')}
        />
      </instancedMesh>
      <instancedMesh ref={shell} args={[model.geometry, undefined, max]} frustumCulled={false}>
        <meshBasicMaterial
          color="#0a0608"
          side={BackSide}
          toneMapped={false}
          onBeforeCompile={patch(true)}
          customProgramCacheKey={() => 'model-outline'}
        />
      </instancedMesh>
      {shadow && (
        <instancedMesh ref={shade} args={[model.geometry, undefined, max]} frustumCulled={false} renderOrder={-1}>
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
