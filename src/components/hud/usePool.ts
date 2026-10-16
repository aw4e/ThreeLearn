import { useEffect, useRef } from 'react'

export function usePool(step: (items: HTMLElement[]) => void) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const items = Array.from(root.current!.children) as HTMLElement[]
    let frame = 0
    const tick = () => {
      step(items)
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [step])

  return root
}
