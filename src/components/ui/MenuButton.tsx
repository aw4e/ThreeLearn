import { motion } from 'framer-motion'
import type { MenuButtonProps } from '../../types'

const SLIDE = { whileHover: { x: -9 } }

export function MenuButton({ label, onClick, primary }: MenuButtonProps) {
  return (
    <motion.button
      className={primary ? 'menu-btn primary' : 'menu-btn'}
      onClick={onClick}
      {...SLIDE}
    >
      {label}
    </motion.button>
  )
}
