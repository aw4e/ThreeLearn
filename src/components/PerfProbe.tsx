import { useFrame } from '@react-three/fiber'
import { perf } from '../game/perf'
import { world } from '../game/world'

let smooth = 16

// Inside the canvas: copies what the renderer did this frame into the shared numbers
export function PerfProbe() {
  useFrame(({ gl }, delta) => {
    const ms = delta * 1000
    smooth += (ms - smooth) * 0.05
    perf.frameMs = smooth
    perf.fps = 1000 / smooth
    perf.windowWorst = Math.max(perf.windowWorst, ms)
    perf.calls = gl.info.render.calls
    perf.triangles = gl.info.render.triangles
    perf.geometries = gl.info.memory.geometries
    perf.textures = gl.info.memory.textures
    perf.enemies = world.enemies.length
  })
  return null
}
