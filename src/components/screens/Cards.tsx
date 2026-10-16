import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { sfx } from '../../platform/audio'
import { SKIP_HEAL } from '../../config/game'
import { useGame } from '../../game/store'
import { FADE, PRESS } from '../../lib/motion'
import { Icon } from '../ui/Icon'
import type { Card } from '../../types'

const TAGS: Record<string, string> = { heal: 'HEAL', random: '???' }

const GRACE = 400

const isAwakened = (card: Card) => card.name.startsWith('Awakened')

const tagOf = (card: Card) =>
  TAGS[card.kind] ?? (card.level === 1 ? 'NEW' : `Lv ${card.level - 1} → ${card.level}`)

const pick = (card: Card) => {
  sfx(isAwakened(card) ? 'awaken' : 'select')
  useGame.getState().choose(card)
}

const selecting = (action: () => void) => () => {
  sfx('select')
  action()
}

export function Cards() {
  const offer = useGame((s) => s.offer)
  const rerolls = useGame((s) => s.rerolls)
  const reroll = useGame((s) => s.reroll)
  const skip = useGame((s) => s.skip)

  useEffect(() => {
    if (!offer) {
      return
    }
    const opened = performance.now()
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || performance.now() - opened < GRACE) {
        return
      }
      const { keys } = useGame.getState()
      if (Object.values(keys).includes(event.code)) {
        return
      }
      const card = offer.cards[Number(event.code.replace('Digit', '')) - 1]
      if (card) {
        pick(card)
      } else if (event.code === 'KeyR' && rerolls > 0) {
        selecting(reroll)()
      } else if (event.code === 'KeyX') {
        selecting(skip)()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [offer, rerolls, reroll, skip])

  return (
    <AnimatePresence>
      {offer && (
        <motion.div className="overlay" {...FADE}>
          <h1 className="scroll-title">{offer.title}</h1>
          <div className="cards">
            {offer.cards.map((card, i) => (
              <motion.button
                key={card.id}
                className={isAwakened(card) ? 'card awakened' : 'card'}
                aria-label={`${card.name}, level ${card.level}. ${card.description}`}
                initial={{ y: 60, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: i * 0.1 }}
                whileHover={{ y: -10, scale: 1.05 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => pick(card)}
              >
                <Icon icon={card.icon} />
                <h2>{card.name}</h2>
                <span className="tag">{tagOf(card)}</span>
                <p>{card.description}</p>
                {!!card.changes?.length && (
                  <ul className="card-changes">
                    {card.changes.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                )}
                {card.synergy && <small className="card-synergy">{card.synergy}</small>}
                <kbd className="card-key">{i + 1}</kbd>
              </motion.button>
            ))}
          </div>
          <div className="actions">
            {rerolls > 0 && (
              <motion.button onClick={selecting(reroll)} {...PRESS}>
                Reroll the fates ({rerolls}) [R]
              </motion.button>
            )}
            <motion.button onClick={selecting(skip)} {...PRESS}>
              Skip, recover {Math.round(SKIP_HEAL * 100)}% health [X]
            </motion.button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
