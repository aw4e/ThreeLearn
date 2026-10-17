import { useMemo } from 'react'

// Gives an instanced mesh its color buffer from the start. Without it three.js adds the buffer on the
// first setColorAt, which switches the material to a new shader and stalls that frame to compile it.
export function InstanceColors({ count }: { count: number }) {
  const colors = useMemo(() => new Float32Array(count * 3).fill(1), [count])
  return <instancedBufferAttribute attach="instanceColor" args={[colors, 3]} />
}
