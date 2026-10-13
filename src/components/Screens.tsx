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
  if (!board.length) return <p>No runs yet. Survive as long as you can.</p>

  return (
    <ol className="board">
      {board.map((score, i) => (
        <li key={i} className={i === lastRank ? 'mine' : undefined}>
          <span>#{i + 1}</span>
          <span>{formatTime(score.time)}</span>
          <span>Lv {score.level}</span>
          <span>{score.kills} kills</span>
        </li>
      ))}
    </ol>
  )
}

// Pick who to play: each hero has its own weapons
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
          <Icon icon={hero.icon} />
          <strong>{hero.name}</strong>
          <small>{hero.description}</small>
          <small className="trait">{hero.traitText}</small>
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
  return (
    <motion.div className="overlay" {...FADE}>
      <h1>ThreeLearn Survivors</h1>
      <p>Move with WASD or arrow keys. Weapons fire on their own. Esc pauses, M mutes.</p>
      <Heroes />
      <div className="actions">
        <motion.button onClick={startRun} {...PRESS}>
          Play
        </motion.button>
      </div>
      <Leaderboard />
      <Settings />
    </motion.div>
  )
}

function Pause() {
  const togglePause = useGame((s) => s.togglePause)

  return (
    <motion.div className="overlay" {...FADE}>
      <h1>Paused</h1>
      <p>Press Esc or P to resume.</p>
      <Settings />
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
      <h1>Game Over</h1>
      <p>
        Level {level}, {kills} kills, {formatTime(time)} in {STAGES[stage].name}
        {lastRank !== null && ` - rank #${lastRank + 1}`}
      </p>
      <Leaderboard />
      <div className="actions">
        <motion.button onClick={startRun} {...PRESS}>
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
