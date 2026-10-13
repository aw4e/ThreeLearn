import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, Object3D } from 'three'
import type { InstancedMesh } from 'three'
import { CAMERA_TILT, CRATE, ENEMY } from '../game/config'
import { drawX, drawZ, world } from '../game/world'
import type { Mortal } from '../game/world'

const MAX_BARS = ENEMY.maxCount + CRATE.max + 1
const BAR_HEIGHT = 0.14
const GAP = 0.25
const BAR_RANGE = 14

const dummy = new Object3D()
const tint = new Color()
const lift = { y: Math.cos(CAMERA_TILT), z: -Math.sin(CAMERA_TILT) }

// Bars float above any damaged enemy or crate. The camera never turns sideways,
// so a bar's left edge is simply x minus half its width.
export function HealthBars() {
  const back = useRef<InstancedMesh>(null!)
  const fill = useRef<InstancedMesh>(null!)

  useFrame(() => {
    let count = 0
    for (const list of [world.enemies, world.crates] as Mortal[][]) {
      for (const body of list) {
        if (body.hp >= body.maxHp || count >= MAX_BARS) continue
        // A far bar is too small to read and only adds clutter, bosses always keep theirs
        if (!(body as { def?: { boss?: boolean } }).def?.boss && Math.hypot(body.x - world.player.x, body.z - world.player.z) > BAR_RANGE) continue

        const ratio = Math.max(0, body.hp / body.maxHp)
        const width = Math.max(body.radius * 1.5, 0.5)
        // Models stand on the ground now, so the bar floats above the head
        const up = body.radius * 1.9 + GAP
        dummy.rotation.set(-CAMERA_TILT, 0, 0)
        dummy.position.set(drawX(body), body.radius + up * lift.y, drawZ(body) + up * lift.z)
        dummy.scale.set(width, BAR_HEIGHT, 1)
        dummy.updateMatrix()
        back.current.setMatrixAt(count, dummy.matrix)

        dummy.position.x = drawX(body) - (width * (1 - ratio)) / 2
        dummy.scale.x = width * ratio
        dummy.updateMatrix()
        fill.current.setMatrixAt(count, dummy.matrix)
        fill.current.setColorAt(count, tint.setHSL(ratio * 0.33, 0.9, 0.5))
        count++
      }
    }

    back.current.count = fill.current.count = count
    if (!count) return
    back.current.instanceMatrix.needsUpdate = true
    fill.current.instanceMatrix.needsUpdate = true
    fill.current.instanceColor!.needsUpdate = true
  })

  return (
    <>
      <instancedMesh
        ref={back}
        args={[undefined, undefined, MAX_BARS]}
        frustumCulled={false}
        renderOrder={10}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#111" depthTest={false} />
      </instancedMesh>
      <instancedMesh
        ref={fill}
        args={[undefined, undefined, MAX_BARS]}
        frustumCulled={false}
        renderOrder={11}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial depthTest={false} />
      </instancedMesh>
    </>
  )
}
