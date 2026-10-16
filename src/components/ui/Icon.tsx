import type { IconProps } from '../../types'
import { spriteUrl } from '../../lib/sprite'

export function Icon({ icon }: IconProps) {
  return (
    <span className="icon">
      {icon.startsWith('icon-') ? <img src={spriteUrl(icon)} alt="" draggable={false} /> : icon}
    </span>
  )
}
