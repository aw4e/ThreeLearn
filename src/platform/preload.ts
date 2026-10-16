import { iconUrl } from '../lib/sprite'

const kept: HTMLImageElement[] = []

export function preloadIcons(icons: string[]) {
  for (const icon of new Set(icons)) {
    if (!icon.startsWith('icon-')) {
      continue
    }
    const image = new Image()
    image.src = iconUrl(icon)
    void image.decode().catch(() => {})
    kept.push(image)
  }
}
