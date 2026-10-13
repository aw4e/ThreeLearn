import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Object3D } from 'three'
import type { InstancedMesh } from 'three'
import { CRATE, ENEMY } from '../game/config'
import { drawnProps } from '../game/scenery'
import { drawX, drawZ, world } from '../game/world'

const MAX_SHADOWS = ENEMY.maxCount + CRATE.max + 800
const dummy = new Object3D()

// One soft dark disc under the player, every enemy, crate, bolt and blade, in a single draw call
export function Shadows() {
  const mesh = useRef<InstancedMesh>(null!)

  useFrame(() => {
    let count = 0
    for (const list of [world.enemies, world.crates, [world.player], world.bullets, world.blades, drawnProps()]) {
      for (const body of list) {
        if (count >= MAX_SHADOWS) break
        dummy.position.set(drawX(body), 0.02, drawZ(body) + body.radius * 0.2)
        dummy.rotation.x = -Math.PI / 2
        dummy.scale.setScalar(body.radius * 1.8 * (body.scale ?? 1))
        dummy.updateMatrix()
        mesh.current.setMatrixAt(count++, dummy.matrix)
      }
    }
    mesh.current.count = count
    mesh.current.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, MAX_SHADOWS]} frustumCulled={false}>
      <circleGeometry args={[0.5, 20]} />
      <meshBasicMaterial color="#000" transparent opacity={0.3} depthWrite={false} />
    </instancedMesh>
  )
}
