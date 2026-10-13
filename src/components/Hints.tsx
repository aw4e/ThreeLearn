import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { isTouch } from '../game/input'
import { useGame } from '../game/store'

const MOVE = isTouch
  ? 'Drag anywhere to move. Weapons fire on their own.'
  : 'Move with WASD or the arrow keys. Weapons fire on their own.'

// Each hint shows until its second, and the run ends the tutorial after the last one
const HINTS = [
  { until: 8, text: MOVE },
  { until: 18, text: 'Collect the glowing gems to gain XP and level up.' },
  { until: 30, text: 'Explore to find barrels. Smash them for a heal or a free upgrade.' },
  { until: 40, text: 'Beat the boss to move on to the next stage.' },
]

export function Hints() {
  const time = useGame((s) => s.time)
  const playing = useGame((s) => s.status === 'playing')
  const seen = useGame((s) => s.hintsSeen)
  const markSeen = useGame((s) => s.markHintsSeen)

  const last = HINTS[HINTS.length - 1].until
  useEffect(() => {
    if (time >= last) markSeen()
  }, [time, last, markSeen])

  const hint = HINTS.find((h) => time < h.until)
  const visible = playing && !seen && hint

  return (
    <div className="hint-wrap">
      <AnimatePresence mode="wait">
        {visible && (
          <motion.div
            key={hint.text}
            className="hint"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            {hint.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
