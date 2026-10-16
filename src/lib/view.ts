import type { Camera } from 'three'
import { Vector3 } from 'three'

export const view = { camera: null as Camera | null, width: 1, height: 1 }

const point = new Vector3()

export function toScreen(x: number, y: number, z: number, margin = 0) {
  if (!view.camera) {
    return null
  }
  point.set(x, y, z).project(view.camera)
  const px = (point.x * 0.5 + 0.5) * view.width
  const py = (-point.y * 0.5 + 0.5) * view.height
  const inside =
    point.z < 1 &&
    px > margin &&
    px < view.width - margin &&
    py > margin &&
    py < view.height - margin
  return { x: px, y: py, inside }
}
