import { useEffect, useRef } from 'react'
import { useGame } from '../game/store'

interface Mote {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  age: number
  life: number
  phase: number
  spark: boolean
}

const EMBERS = 40
// Drawn at half size and 30 frames a second: soft light needs neither, and the menu must stay cheap
const SCALE = 0.5
const FRAME_MS = 1000 / 30
const SPARKS_PER_BURST = 9
// Torches on the hall walls, as a share of the screen width and height
const TORCHES: [number, number][] = [
  [0.04, 0.72],
  [0.96, 0.72],
]
// Largest step, so a stalled tab does not fling every ember at once
const MAX_STEP = 0.05

// A soft round light drawn once, then stamped for every ember and flame
function sprite(size: number, core: string, edge: string) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  gradient.addColorStop(0, core)
  gradient.addColorStop(0.35, edge)
  gradient.addColorStop(1, 'rgba(255, 120, 20, 0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)
  return canvas
}

// Living light for the home menu: embers drifting up on the draft, sparks thrown off the
// torches and flames that never burn steady. One canvas, no per-frame allocations.
export function MenuFx({ paused }: { paused: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const calm = useGame((s) => s.reduceEffects)

  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx || paused || calm) {
      ctx?.clearRect(0, 0, el?.width ?? 0, el?.height ?? 0)
      return
    }

    const ember = sprite(32, 'rgba(255, 220, 140, 1)', 'rgba(255, 140, 40, 0.55)')
    const flame = sprite(128, 'rgba(255, 200, 100, 0.9)', 'rgba(255, 110, 20, 0.35)')
    const motes: Mote[] = []
    let width = 0
    let height = 0
    let burst = 0.6
    let last = performance.now()
    let time = 0
    let frame = 0

    const resize = () => {
      width = el.clientWidth
      height = el.clientHeight
      el.width = width * SCALE
      el.height = height * SCALE
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const rise = (): Mote => ({
      x: Math.random() * width,
      y: height + 10,
      vx: (Math.random() - 0.5) * 12,
      vy: -(18 + Math.random() * 40),
      size: 4 + Math.random() * 9,
      age: 0,
      life: 5 + Math.random() * 6,
      phase: Math.random() * 6.28,
      spark: false,
    })

    const throwSparks = () => {
      const [tx, ty] = TORCHES[Math.floor(Math.random() * TORCHES.length)]
      for (let i = 0; i < SPARKS_PER_BURST; i++) {
        const side = tx < 0.5 ? 1 : -1
        motes.push({
          x: tx * width,
          y: ty * height,
          vx: side * (30 + Math.random() * 110),
          vy: -(60 + Math.random() * 160),
          size: 3 + Math.random() * 4,
          age: 0,
          life: 0.7 + Math.random() * 0.9,
          phase: 0,
          spark: true,
        })
      }
    }

    for (let i = 0; i < EMBERS; i++) {
      const m = rise()
      m.y = Math.random() * height
      m.age = Math.random() * m.life
      motes.push(m)
    }

    const draw = (now: number) => {
      if (now - last < FRAME_MS - 2) {
        frame = requestAnimationFrame(draw)
        return
      }
      const dt = Math.min(MAX_STEP, (now - last) / 1000)
      last = now
      time += dt
      ctx.clearRect(0, 0, width, height)
      ctx.globalCompositeOperation = 'lighter'

      // A pulsing halo behind the title
      const halo = 0.7 + 0.3 * Math.sin(time * 1.8)
      const reach = Math.min(width, height) * 0.5
      ctx.globalAlpha = 0.35 * halo
      ctx.drawImage(flame, width * 0.3 - reach, height * 0.45 - reach, reach * 2, reach * 2)

      // Torch flames: two sine waves out of step make a flicker that does not repeat evenly
      for (let i = 0; i < TORCHES.length; i++) {
        const flicker = 0.75 + 0.18 * Math.sin(time * 11 + i * 2) + 0.12 * Math.sin(time * 27 + i * 5)
        const radius = Math.min(width, height) * 0.34 * flicker
        ctx.globalAlpha = 0.55 * flicker
        ctx.drawImage(flame, TORCHES[i][0] * width - radius, TORCHES[i][1] * height - radius, radius * 2, radius * 2)
      }

      burst -= dt
      if (burst <= 0) {
        throwSparks()
        burst = 1.2 + Math.random() * 2
      }

      let live = 0
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i]
        m.age += dt
        if (m.age >= m.life) {
          if (m.spark) continue
          motes[live++] = rise()
          continue
        }
        if (m.spark) m.vy += 260 * dt
        else m.x += Math.sin(time * 0.9 + m.phase) * 14 * dt
        m.x += m.vx * dt
        m.y += m.vy * dt
        const t = m.age / m.life
        // Fade in fast, then burn out slowly; embers also flutter
        const fade = Math.min(1, t * 8) * (1 - t)
        ctx.globalAlpha = fade * (m.spark ? 1 : 0.55 + 0.45 * Math.sin(time * 9 + m.phase))
        const size = m.size * (m.spark ? 1 - t * 0.6 : 1 - t * 0.5)
        ctx.drawImage(ember, m.x - size, m.y - size, size * 2, size * 2)
        motes[live++] = m
      }
      motes.length = live

      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [paused, calm])

  return <canvas ref={canvas} className="menu-fx" />
}
