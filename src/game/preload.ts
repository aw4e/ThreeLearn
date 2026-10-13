// Icons are fetched and decoded as soon as the game opens, so a card never waits for its picture.
// The images are kept here so the browser does not drop them from its cache.
const kept: HTMLImageElement[] = []

export function preloadIcons(icons: string[]) {
  for (const icon of new Set(icons)) {
    if (!icon.startsWith('icon-')) continue
    const image = new Image()
    image.src = `${import.meta.env.BASE_URL}sprites/${icon}.png`
    void image.decode().catch(() => {})
    kept.push(image)
  }
}
