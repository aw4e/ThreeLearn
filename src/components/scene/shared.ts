import { Color, SRGBColorSpace } from 'three'
import type { Texture } from 'three'

export const modelUrl = (name: string) => `${import.meta.env.BASE_URL}models/${name}.glb`

// models with a lighter copy written by tools/blender/lod.py
export const LOD_MODELS = new Set([
  'archer',
  'boss-demon',
  'boss-golem',
  'boss-ogre',
  'boss-troll',
  'boss-yeti',
  'brute',
  'bull',
  'cultist',
  'elite',
  'ghoul',
  'grunt',
  'knight',
  'runner',
  'wizard',
])

export const detailUrl = (name: string, lod: boolean) =>
  lod && LOD_MODELS.has(name) ? `${import.meta.env.BASE_URL}models/lod/${name}.glb` : modelUrl(name)

export { spriteUrl } from '../../lib/sprite'

export const glsl = (...lines: string[]) => lines.join('\n')

export const FLASH = new Color(2.5, 2.5, 2.5)

// parsing a css color string is slow, and the layers set one per instance every frame
const parsed = new Map<string, Color>()
export function colorOf(style: string) {
  let color = parsed.get(style)
  if (!color) {
    color = new Color(style)
    parsed.set(style, color)
  }
  return color
}

export function cloneSrgbTexture(source: Texture) {
  const copy = source.clone()
  copy.colorSpace = SRGBColorSpace
  copy.needsUpdate = true
  return copy
}
