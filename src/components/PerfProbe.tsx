import { useFrame } from '@react-three/fiber'
import { perf } from '../game/perf'
import { useGame } from '../game/store'
import { world } from '../game/world'

let smooth = 16
// Seconds the frame rate has stayed low, and a rest after each drop so the new tier can settle
let slowFor = 0
let rest = 0
const SLOW_FPS = 40
const SLOW_SECONDS = 2
const REST_SECONDS = 3

// Inside the canvas: copies what the renderer did this frame into the shared numbers
export function PerfProbe() {
  useFrame(({ gl }, delta) => {
    // A frame that comes after a long gap is a redraw of a frozen screen, not a slow frame
    if (delta > 0.25) return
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

    // On auto quality, a frame rate that stays low steps the quality down a tier
    const game = useGame.getState()
    if (game.quality !== 'auto' || game.status !== 'playing' || delta > 0.5) {
      slowFor = 0
      return
    }
    rest = Math.max(0, rest - delta)
    slowFor = perf.fps < SLOW_FPS && !rest ? slowFor + delta : 0
    if (slowFor > SLOW_SECONDS && game.autoTier > 0) {
      game.dropTier()
      slowFor = 0
      rest = REST_SECONDS
      smooth = 60
    }
  })
  return null
}
