import { useFrame, useLoader } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Color, RepeatWrapping, TextureLoader } from 'three'
import type { Mesh, ShaderMaterial } from 'three'
import { STAGES } from '../../data/stages'
import { FOG, TRANSITION } from '../../config/game'
import { useGame } from '../../game/store'
import { drawX, drawZ, world } from '../../game/world'
import { cloneSrgbTexture, glsl, spriteUrl } from './shared'

const TILE = 14
const REACH = 400

const VERTEX = glsl(
  'varying vec2 vWorld;',
  'varying vec3 vView;',
  'void main() {',
  '  vec4 world = modelMatrix * vec4(position, 1.0);',
  '  vWorld = world.xz;',
  '  vView = (viewMatrix * world).xyz;',
  '  gl_Position = projectionMatrix * viewMatrix * world;',
  '}',
)

const FRAGMENT = glsl(
  'uniform sampler2D uOld;',
  'uniform sampler2D uNew;',
  'uniform vec2 uCenter;',
  'uniform float uFront;',
  'uniform float uEdge;',
  'uniform float uTile;',
  'uniform vec3 uFogColor;',
  'uniform float uFogNear;',
  'uniform float uFogFar;',
  'varying vec2 vWorld;',
  'varying vec3 vView;',
  'float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
  'float vnoise(vec2 p) {',
  '  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);',
  '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);',
  '}',
  'void main() {',
  '  vec2 uv = vec2(vWorld.x, -vWorld.y) / uTile;',
  '  float inside = 1.0 - smoothstep(uFront - uEdge, uFront + uEdge, distance(vWorld, uCenter));',
  '  vec3 color = mix(texture2D(uOld, uv).rgb, texture2D(uNew, uv).rgb, inside);',
  '  float blotch = vnoise(vWorld / 23.0) * 0.6 + vnoise(vWorld / 7.0) * 0.4;',
  '  color *= 0.82 + blotch * 0.36;',
  '  color += vec3(0.02, 0.015, -0.01) * (blotch - 0.5);',
  '  float rim = (inside * (1.0 - inside)) * 4.0 * step(0.0, uFront);',
  '  color += rim * vec3(0.45, 0.38, 0.22);',
  '  color = mix(color, uFogColor, smoothstep(uFogNear, uFogFar, length(vView)));',
  '  gl_FragColor = vec4(color, 1.0);',
  '  #include <tonemapping_fragment>',
  '  #include <colorspace_fragment>',
  '}',
)

export function Ground() {
  const loaded = useLoader(
    TextureLoader,
    STAGES.map((stage) => spriteUrl(stage.ground)),
  )
  const textures = useMemo(
    () =>
      loaded.map((source) => {
        const copy = cloneSrgbTexture(source)
        copy.wrapS = copy.wrapT = RepeatWrapping
        copy.anisotropy = 8
        return copy
      }),
    [loaded],
  )
  const mesh = useRef<Mesh>(null!)
  const material = useRef<ShaderMaterial>(null!)
  const uniforms = useMemo(
    () => ({
      uOld: { value: textures[0] },
      uNew: { value: textures[0] },
      uCenter: { value: [0, 0] },
      uFront: { value: -1 },
      uEdge: { value: TRANSITION.edge },
      uTile: { value: TILE },
      uFogColor: { value: new Color() },
      uFogNear: { value: FOG.near },
      uFogFar: { value: FOG.far },
    }),
    [textures],
  )

  useFrame(({ scene }) => {
    if (scene.fog) {
      material.current.uniforms.uFogColor.value.copy(scene.fog.color)
    }
    mesh.current.position.set(drawX(world.player), 0, drawZ(world.player))
    const { uniforms: live } = material.current
    const t = world.transition
    live.uNew.value = textures[useGame.getState().stage]
    live.uOld.value = textures[t ? t.from : useGame.getState().stage]
    live.uCenter.value = t ? [t.x, t.z] : [0, 0]
    live.uFront.value = t ? t.age * TRANSITION.speed : -1
  })

  return (
    <mesh ref={mesh} rotation-x={-Math.PI / 2} frustumCulled={false}>
      <planeGeometry args={[REACH, REACH]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={VERTEX}
        fragmentShader={FRAGMENT}
      />
    </mesh>
  )
}
