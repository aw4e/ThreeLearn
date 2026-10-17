import { useMemo, useRef } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { AdditiveBlending, Color, NormalBlending, Object3D, TextureLoader } from 'three'
import type {
  InstancedBufferAttribute,
  InstancedMesh,
  WebGLProgramParametersWithUniforms,
} from 'three'
import { CAMERA_TILT, FEEL } from '../../config/game'
import { drawX, drawZ } from '../../game/world'
import type { Body, EntityLayerProps, FxLayerProps, Look, SpriteLayerProps } from '../../types'
import { cloneSrgbTexture, colorOf, FLASH, glsl, spriteUrl } from './shared'
import { InstanceColors } from './InstanceColors'

const SLANT = Math.sin(CAMERA_TILT)

function fadePatch(shader: WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      glsl('#include <common>', 'attribute float aFade;', 'varying float vFade;'),
    )
    .replace('#include <begin_vertex>', glsl('#include <begin_vertex>', 'vFade = aFade;'))
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', glsl('#include <common>', 'varying float vFade;'))
    .replace(
      '#include <alphatest_fragment>',
      glsl('diffuseColor.a *= vFade;', '#include <alphatest_fragment>'),
    )
}

const dummy = new Object3D()
const tint = new Color()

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
    if (!count) {
      return
    }

    for (let i = 0; i < count; i++) {
      const body = bodies[i]

      const look = (animate as ((body: Body) => Look) | undefined)?.(body)
      const y =
        (flat === undefined ? body.radius : flat + body.radius * 0.001) +
        (look?.lift ?? 0) +
        (body.lift ?? 0)
      const x = drawX(body) + (look?.dx ?? 0)
      const z = drawZ(body)
      dummy.position.set(x, y, z)
      dummy.rotation.set(flat === undefined ? -CAMERA_TILT : -Math.PI / 2, 0, 0)

      if (body.angle !== undefined && flat === undefined) {
        dummy.rotation.z = Math.atan2(-Math.sin(body.angle) * SLANT, Math.cos(body.angle))
      }
      if (look?.spin && flat !== undefined) {
        dummy.rotation.z = look.spin
      }
      dummy.scale.setScalar(body.radius * 2 * size * (look?.scale ?? 1))
      dummy.updateMatrix()
      mesh.current.setMatrixAt(i, dummy.matrix)
      if (!texture) {
        tint.copy(colorOf(body.color ?? color))
      } else if (body.color === FEEL.flashColor) {
        tint.copy(FLASH)
      } else if (tinted) {
        tint.copy(colorOf(body.color ?? color))
      } else {
        tint.setRGB(1, 1, 1)
      }
      if (animate) {
        fade.current.array[i] = Math.max(0, look?.fade ?? 1)
      }
      mesh.current.setColorAt(i, tint)
    }

    mesh.current.instanceMatrix.needsUpdate = true
    mesh.current.instanceColor!.needsUpdate = true
    if (animate) {
      fade.current.needsUpdate = true
    }
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, max]} frustumCulled={false}>
      <InstanceColors count={max} />
      {texture ? (
        <planeGeometry args={[1, 1]}>
          {animate && (
            <instancedBufferAttribute ref={fade} attach="attributes-aFade" args={[fades, 1]} />
          )}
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

export function SpriteLayer({ name, ...rest }: SpriteLayerProps) {
  const loaded = useLoader(TextureLoader, spriteUrl(name))
  const texture = useMemo(() => cloneSrgbTexture(loaded), [loaded])
  return <EntityLayer {...rest} texture={texture} />
}

export function FxLayer(props: FxLayerProps) {
  return <SpriteLayer color="white" soft additive {...props} />
}
