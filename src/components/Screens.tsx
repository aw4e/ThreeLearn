import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CLASSES } from '../data/classes'
import { UPGRADES } from '../data/upgrades'
import { STAGES } from '../data/stages'
import { useGame } from '../game/store'
import { exitToMenu, startRun } from '../game/systems'
import { formatTime } from '../game/utils'
import { Icon } from './Icon'
import { FADE, PRESS } from './motion'
import { Settings } from './Settings'

function Leaderboard() {
  const { board, lastRank } = useGame()
  if (!board.length) return <p className="empty">No tales yet. Survive as long as you can.</p>

  return (
    <ol className="board">
      {board.map((score, i) => (
        <li key={i} className={i === lastRank ? 'mine' : undefined}>
          <span>#{i + 1}</span>
          <span>{formatTime(score.time)}</span>
          <span>Lv {score.level}</span>
          <span>{score.kills} slain</span>
        </li>
      ))}
    </ol>
  )
}

// Pick who to play: each hero has its own weapons and a trait
function Heroes() {
  const classId = useGame((s) => s.classId)
  const setClass = useGame((s) => s.setClass)

  return (
    <div className="heroes">
      {Object.entries(CLASSES).map(([id, hero]) => (
        <motion.button
          key={id}
          className={id === classId ? 'hero picked' : 'hero'}
          aria-pressed={id === classId}
          aria-label={`${hero.name}: ${hero.traitText}`}
          onClick={() => setClass(id)}
          {...PRESS}
        >
          <img
            className="portrait"
            src={`${import.meta.env.BASE_URL}sprites/portrait-${hero.model}.png`}
            alt=""
            draggable={false}
          />
          <strong>{hero.name}</strong>
          <small className="trait">{hero.traitText}</small>
          <small>{hero.description}</small>
          <span className="hero-weapons">
            {hero.weapons.map((weapon) => (
              <Icon key={weapon} icon={UPGRADES[weapon].icon} />
            ))}
          </span>
        </motion.button>
      ))}
    </div>
  )
}

function Menu() {
  const [panel, setPanel] = useState<'hall' | 'options' | null>(null)
  const toggle = (name: 'hall' | 'options') => setPanel((now) => (now === name ? null : name))

  return (
    <motion.div className="overlay menu" {...FADE}>
      <header className="title">
        <small>~ A tale of steel and sorcery ~</small>
        <h1>ThreeLearn</h1>
        <h2>Survivors</h2>
      </header>
      <Heroes />
      <div className="actions">
        <motion.button className="primary" onClick={startRun} {...PRESS}>
          Begin the hunt
        </motion.button>
        <motion.button onClick={() => toggle('hall')} {...PRESS}>
          Hall of fame
        </motion.button>
        <motion.button onClick={() => toggle('options')} {...PRESS}>
          Options
        </motion.button>
      </div>
      {panel === 'hall' && (
        <section className="panel">
          <h3>Hall of fame</h3>
          <Leaderboard />
        </section>
      )}
      {panel === 'options' && (
        <section className="panel">
          <h3>Options</h3>
          <Settings />
        </section>
      )}
      <p className="controls">WASD or arrows to move · weapons strike on their own · Esc pauses · M mutes</p>
    </motion.div>
  )
}

function Pause() {
  const togglePause = useGame((s) => s.togglePause)

  return (
    <motion.div className="overlay" {...FADE}>
      <h1 className="scroll-title">Paused</h1>
      <p>Press Esc or P to resume.</p>
      <section className="panel">
        <Settings />
      </section>
      <div className="actions">
        <motion.button onClick={togglePause} {...PRESS}>
          Resume
        </motion.button>
        <motion.button onClick={exitToMenu} {...PRESS}>
          Menu
        </motion.button>
      </div>
    </motion.div>
  )
}

function Result() {
  const { stage, level, time, kills, lastRank } = useGame()

  return (
    <motion.div className="overlay" {...FADE}>
      <h1 className="scroll-title fallen">You have fallen</h1>
      <p>
        Level {level}, {kills} kills, {formatTime(time)} in {STAGES[stage].name}
        {lastRank !== null && ` - rank #${lastRank + 1}`}
      </p>
      <section className="panel">
        <h3>Hall of fame</h3>
        <Leaderboard />
      </section>
      <div className="actions">
        <motion.button className="primary" onClick={startRun} {...PRESS}>
          Retry
        </motion.button>
        <motion.button onClick={exitToMenu} {...PRESS}>
          Menu
        </motion.button>
      </div>
    </motion.div>
  )
}

export function Screens() {
  const status = useGame((s) => s.status)

  return (
    <AnimatePresence mode="wait">
      {status === 'menu' && <Menu key="menu" />}
      {status === 'paused' && <Pause key="pause" />}
      {status === 'dead' && <Result key="result" />}
    </AnimatePresence>
  )
}
