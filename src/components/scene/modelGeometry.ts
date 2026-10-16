import {
  BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  Frustum,
  Matrix4,
  Mesh,
  Sphere,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Camera, MeshStandardMaterial, Object3D } from 'three'
import { world } from '../../game/world'

const SWING_NAME = /^(swing|knee|hold|aim|wield)\|([pm])\|(\d+)\|(\d+)\|(-?\d+)\|/

const CARRY_WEIGHT: Record<string, number> = { hold: 0.3, aim: 0.05, wield: 0.07 }

function swingAttribute(name: string, count: number) {
  const swing = new Float32Array(count * 4)
  const limb = SWING_NAME.exec(name)
  if (!limb) {
    return swing
  }
  const side = limb[2] === 'p' ? 1 : -1
  const weight = CARRY_WEIGHT[limb[1]] ?? 1
  for (let i = 0; i < count; i++) {
    swing[i * 4] = side * weight
    swing[i * 4 + 1] = Number(limb[3]) / 100
    swing[i * 4 + 2] = Number(limb[4]) / 100
    swing[i * 4 + 3] = -Number(limb[5]) / 100
  }
  return swing
}

function bakeMesh(node: Mesh) {
  const material = node.material as MeshStandardMaterial
  const geometry = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone()
  geometry.applyMatrix4(node.matrixWorld)
  const count = geometry.getAttribute('position').count
  const glows = material.emissive.r + material.emissive.g + material.emissive.b > 0.01
  const painted = geometry.getAttribute('color')
  const color = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    material.color.toArray(color, i * 3)
    if (painted) {
      color[i * 3] *= painted.getX(i)
      color[i * 3 + 1] *= painted.getY(i)
      color[i * 3 + 2] *= painted.getZ(i)
    }
  }
  const kept = new BufferGeometry()
  kept.setAttribute('position', geometry.getAttribute('position'))
  kept.setAttribute('normal', geometry.getAttribute('normal'))
  kept.setAttribute('color', new BufferAttribute(color, 3))
  kept.setAttribute('aSwing', new BufferAttribute(swingAttribute(node.name, count), 4))
  kept.setAttribute(
    'aGlow',
    new Float32BufferAttribute(
      new Array(count).fill(glows ? Math.min(material.emissiveIntensity, 1.5) : 0),
      1,
    ),
  )
  return kept
}

export function buildModel(root: Object3D) {
  root.updateMatrixWorld(true)
  const parts: BufferGeometry[] = []
  root.traverse((node) => {
    if (node instanceof Mesh) {
      parts.push(bakeMesh(node))
    }
  })
  const geometry = mergeGeometries(parts, false)
  geometry.computeBoundingBox()
  const box = geometry.boundingBox!
  const unit = Math.max(box.max.x - box.min.x, box.max.y - box.min.y) * 1.12
  return { geometry, unit, floor: box.min.y, mid: (box.min.y + box.max.y) / 2 }
}

const frustum = new Frustum()
const projection = new Matrix4()
const ball = new Sphere()
let frustumFrame = -1

export function inView(camera: Camera, x: number, z: number, radius: number) {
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
