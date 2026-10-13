import { useMemo, useRef } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { AdditiveBlending, Color, NormalBlending, Object3D, SRGBColorSpace, TextureLoader } from 'three'
import type { InstancedBufferAttribute, InstancedMesh, Texture, WebGLProgramParametersWithUniforms } from 'three'
import { CAMERA_TILT, FEEL } from '../game/config'
import { drawX, drawZ } from '../game/world'
import type { Body } from '../game/utils'

// How an effect looks at this moment: bigger or smaller, brighter or dimmer, turned, or held up in the air
export interface Look {
  scale?: number
  fade?: number
  spin?: number
  lift?: number
  dx?: number
}

interface EntityLayerProps {
  source: () => Body[]
  color: string
  max: number
  flat?: number
  opacity?: number
  sides?: number
  texture?: Texture
  // Soft edged fx: blended instead of cut out
  soft?: boolean
  // Drawn size relative to the body, for sprites that carry padding
  size?: number
  // A textured sprite takes the color of each body, for white glows that suit any color
  tinted?: boolean
  // Glows instead of covering, so an effect fades out by dimming
  additive?: boolean
  // Changes how each body looks over its life
  animate?: (body: never) => Look
}

// Vertical screen distance per world distance along z, from the camera angle
const SLANT = Math.sin(CAMERA_TILT)
// Lets each instance be more or less see-through
const NL = String.fromCharCode(10)
function fadePatch(shader: WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', ['#include <common>', 'attribute float aFade;', 'varying float vFade;'].join(NL))
    .replace('#include <begin_vertex>', ['#include <begin_vertex>', 'vFade = aFade;'].join(NL))
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', ['#include <common>', 'varying float vFade;'].join(NL))
    .replace('#include <alphatest_fragment>', ['diffuseColor.a *= vFade;', '#include <alphatest_fragment>'].join(NL))
}

const dummy = new Object3D()
const tint = new Color()
// A hit flash overexposes a sprite, since a sprite has its own colors
const FLASH = new Color(2.5, 2.5, 2.5)

// Draws many bodies as discs in one draw call. Upright discs face the camera,
// flat ones lie on the ground at the given height. A body color overrides the
// layer color. With a texture each body is a sprite and its color only tints it.
export function EntityLayer({
  source,
  color,
  max,
  flat,
  opacity = 1,
  sides = 24,
  texture,
  soft,
  size = 1,
  additive,
  animate,
  tinted,
}: EntityLayerProps) {
  const mesh = useRef<InstancedMesh>(null!)
  const fade = useRef<InstancedBufferAttribute>(null!)
  const fades = useMemo(() => new Float32Array(max).fill(1), [max])
  useFrame(() => {
    const bodies = source()
    const count = Math.min(bodies.length, max)
    mesh.current.count = count
    if (!count) return

    for (let i = 0; i < count; i++) {
      const body = bodies[i]
      // Radius nudges the height so overlapping flat discs never fight for depth
      const look = (animate as ((body: Body) => Look) | undefined)?.(body)
      const y = (flat === undefined ? body.radius : flat + body.radius * 0.001) + (look?.lift ?? 0) + (body.lift ?? 0)
      const x = drawX(body) + (look?.dx ?? 0)
      const z = drawZ(body)
      dummy.position.set(x, y, z)
      dummy.rotation.set(flat === undefined ? -CAMERA_TILT : -Math.PI / 2, 0, 0)
      // A heading turns the sprite in the plane it faces, and the ground is seen at a slant
      if (body.angle !== undefined && flat === undefined) {
        dummy.rotation.z = Math.atan2(-Math.sin(body.angle) * SLANT, Math.cos(body.angle))
      }
      if (look?.spin && flat !== undefined) dummy.rotation.z = look.spin
      dummy.scale.setScalar(body.radius * 2 * size * (look?.scale ?? 1))
      dummy.updateMatrix()
      mesh.current.setMatrixAt(i, dummy.matrix)
      if (!texture) tint.set(body.color ?? color)
      else if (body.color === FEEL.flashColor) tint.copy(FLASH)
      else if (tinted) tint.set(body.color ?? color)
      else tint.set('white')
      if (animate) fade.current.array[i] = Math.max(0, look?.fade ?? 1)
      mesh.current.setColorAt(i, tint)
    }

    mesh.current.instanceMatrix.needsUpdate = true
    mesh.current.instanceColor!.needsUpdate = true
    if (animate) fade.current.needsUpdate = true
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, max]} frustumCulled={false}>
      {texture ? (
        <planeGeometry args={[1, 1]}>
          {animate && <instancedBufferAttribute ref={fade} attach="attributes-aFade" args={[fades, 1]} />}
        </planeGeometry>
      ) : (
        <circleGeometry args={[0.5, sides]} />
      )}
      <meshBasicMaterial
        map={texture}
        onBeforeCompile={animate ? fadePatch : undefined}
        customProgramCacheKey={() => (animate ? 'fade' : 'plain')}
        alphaTest={texture && !soft ? 0.4 : 0}
        transparent={opacity < 1 || soft || additive}
        blending={additive ? AdditiveBlending : NormalBlending}
        opacity={opacity}
        depthWrite={opacity === 1 && !soft && !additive}
      />
    </instancedMesh>
  )
}

const spriteUrl = (name: string) => `${import.meta.env.BASE_URL}sprites/${name}.png`

// An EntityLayer that draws every body as the sprite in public/sprites/<name>.png
export function SpriteLayer({ name, ...rest }: Omit<EntityLayerProps, 'texture'> & { name: string }) {
  const loaded = useLoader(TextureLoader, spriteUrl(name))
  const texture = useMemo(() => {
    const copy = loaded.clone()
    copy.colorSpace = SRGBColorSpace
    copy.needsUpdate = true
    return copy
  }, [loaded])
  return <EntityLayer {...rest} texture={texture} />
}
