import { AnimatePresence, motion } from 'framer-motion'
import { sfx } from '../game/audio'
import { useGame } from '../game/store'
import { FADE, PRESS } from './motion'
import { Icon } from './Icon'

const TAGS: Record<string, string> = { heal: 'HEAL', random: '???' }

export function Cards() {
  const offer = useGame((s) => s.offer)
  const choose = useGame((s) => s.choose)
  const rerolls = useGame((s) => s.rerolls)
  const reroll = useGame((s) => s.reroll)

  return (
    <AnimatePresence>
      {offer && (
        <motion.div className="overlay" {...FADE}>
          <h1 className="scroll-title">{offer.title}</h1>
          <div className="cards">
            {offer.cards.map((card, i) => (
              <motion.button
                key={card.id}
                className={card.name.startsWith('Awakened') ? 'card awakened' : 'card'}
                aria-label={`${card.name}, level ${card.level}. ${card.description}`}
                initial={{ y: 60, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: i * 0.1 }}
                whileHover={{ y: -10, scale: 1.05 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  sfx(card.name.startsWith('Awakened') ? 'awaken' : 'select')
                  choose(card)
                }}
              >
                <Icon icon={card.icon} />
                <h2>{card.name}</h2>
                <span className="tag">
                  {TAGS[card.kind] ?? (card.level === 1 ? 'NEW' : `Lv ${card.level - 1} → ${card.level}`)}
                </span>
                <p>{card.description}</p>
              </motion.button>
            ))}
          </div>
          {rerolls > 0 && (
            <div className="actions">
              <motion.button
                onClick={() => {
                  sfx('select')
                  reroll()
                }}
                {...PRESS}
              >
                Reroll the fates ({rerolls})
              </motion.button>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
