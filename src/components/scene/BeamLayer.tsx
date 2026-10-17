import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, Color, Object3D } from 'three'
import type { InstancedMesh } from 'three'
import { useGame } from '../../game/store'
import { world } from '../../game/world'
import { InstanceColors } from './InstanceColors'

const MAX_SEGMENTS = 800

const BENDS = 5
const JITTER = 0.45
const HEIGHT = 0.9
const LAYERS: [number, number, number, number][] = [
  [0.34, 0.12, 0.35, 0.8],
  [0.09, 1, 1, 1],
]
const dummy = new Object3D()
const tint = new Color()

export function BeamLayer() {
  const mesh = useRef<InstancedMesh>(null!)

  useFrame(() => {
    const calm = useGame.getState().reduceEffects
    let count = 0
    for (const beam of world.beams) {
      const fade = Math.max(0, beam.life / beam.maxLife)
      for (let i = 0; i + 1 < beam.points.length; i++) {
        const a = beam.points[i]
        const b = beam.points[i + 1]
        let px = a.x
        let pz = a.z
        for (let k = 1; k <= BENDS; k++) {
          const t = k / BENDS

          const wander = k === BENDS || calm ? 0 : JITTER
          const nx = a.x + (b.x - a.x) * t + (Math.random() - 0.5) * wander * 2
          const nz = a.z + (b.z - a.z) * t + (Math.random() - 0.5) * wander * 2
          if (count >= MAX_SEGMENTS) {
            break
          }
          const dx = nx - px
          const dz = nz - pz
          // a wide blue glow with a thin white-hot core inside it
          const length = Math.hypot(dx, dz)
          for (const [width, r, g, b] of LAYERS) {
            if (count >= MAX_SEGMENTS) {
              break
            }
            dummy.position.set((px + nx) / 2, HEIGHT, (pz + nz) / 2)
            dummy.rotation.set(0, -Math.atan2(dz, dx), 0)
            dummy.scale.set(length + width, width * fade + 0.02, width * fade + 0.02)
            dummy.updateMatrix()
            mesh.current.setMatrixAt(count, dummy.matrix)
            mesh.current.setColorAt(count, tint.setRGB(r * fade, g * fade, b * fade))
            count++
          }
          px = nx
          pz = nz
        }
      }
    }
    mesh.current.count = count
    if (!count) {
      return
    }
    mesh.current.instanceMatrix.needsUpdate = true
    mesh.current.instanceColor!.needsUpdate = true
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, MAX_SEGMENTS]} frustumCulled={false}>
      <InstanceColors count={MAX_SEGMENTS} />
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial
        blending={AdditiveBlending}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </instancedMesh>
  )
}
