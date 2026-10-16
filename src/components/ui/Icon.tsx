import type { IconProps } from '../../types'
import { iconUrl } from '../../lib/sprite'

export function Icon({ icon }: IconProps) {
  return (
    <span className="icon">
      {icon.startsWith('icon-') ? <img src={iconUrl(icon)} alt="" draggable={false} /> : icon}
    </span>
  )
}
