import { AnimatePresence, motion } from 'framer-motion'
import { STAGES } from '../data/stages'
import { useGame } from '../game/store'

const SHOW_FOR = 3

// Announces the stage for a few seconds when a run starts and after every boss
export function StageBanner() {
  const stage = useGame((s) => s.stage)
  const playing = useGame((s) => s.status === 'playing' || s.status === 'choosing')
  const visible = useGame((s) => s.time - s.stageSince < SHOW_FOR)
  const { icon, name } = STAGES[stage]

  return (
    <div className="banner-wrap">
      <AnimatePresence>
        {playing && visible && (
          <motion.div
            key={stage}
            className="banner"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
          >
            <small>Chapter {stage + 1} of {STAGES.length}</small>
            <h2>
              <span aria-hidden="true">{icon}</span> {name}
            </h2>
            <i className="flourish" aria-hidden="true" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
