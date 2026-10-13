// Names starting with icon- are images in public/sprites, anything else is drawn as text
export function Icon({ icon }: { icon: string }) {
  if (!icon.startsWith('icon-')) return <span className="icon">{icon}</span>

  return (
    <span className="icon">
      <img src={`${import.meta.env.BASE_URL}sprites/${icon}.png`} alt="" draggable={false} />
    </span>
  )
}
