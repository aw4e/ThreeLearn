import { useEffect, useState } from 'react'
import { perf } from '../../platform/perf'

export function PerfOverlay() {
  const [shown, setShown] = useState(false)
  const [text, setText] = useState('')

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code === 'F3' && !event.repeat) {
        event.preventDefault()
        setShown((on) => !on)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!shown) {
      return
    }
    const timer = window.setInterval(() => {
      const worst = perf.windowWorst
      perf.windowWorst = 0
      setText(
        [
          `${perf.fps.toFixed(0)} fps  ${perf.frameMs.toFixed(1)} ms  worst ${worst.toFixed(0)} ms`,
          `${perf.calls} draw calls  ${(perf.triangles / 1000).toFixed(0)}k triangles`,
          `${perf.geometries} geometries  ${perf.textures} textures  ${perf.programs} shaders  ${perf.enemies} enemies`,
        ].join('\n'),
      )
    }, 500)
    return () => window.clearInterval(timer)
  }, [shown])

  if (!shown) {
    return null
  }
  return (
    <pre className="perf" aria-hidden="true">
      {text}
    </pre>
  )
}
