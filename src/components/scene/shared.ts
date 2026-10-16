import { Color, SRGBColorSpace } from 'three'
import type { Texture } from 'three'

export const modelUrl = (name: string) => `${import.meta.env.BASE_URL}models/${name}.glb`

export { spriteUrl } from '../../lib/sprite'

export const glsl = (...lines: string[]) => lines.join('\n')

export const FLASH = new Color(2.5, 2.5, 2.5)

export function cloneSrgbTexture(source: Texture) {
  const copy = source.clone()
  copy.colorSpace = SRGBColorSpace
  copy.needsUpdate = true
  return copy
}
