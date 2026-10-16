import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CLASSES } from '../../data/classes'
import { UPGRADES } from '../../data/upgrades'
import { STAGES } from '../../data/stages'
import { useGame } from '../../game/store'
import { exitToMenu, resumeRun, startRun } from '../../game/systems'
import { owned, playerStats, slotInfo } from '../../game/upgrades'
import { formatTime } from '../../lib/math'
import { Icon } from '../ui/Icon'
import { spriteUrl } from '../../lib/sprite'
import { MenuFx } from './MenuFx'
import { FADE, PRESS } from '../../lib/motion'
import { MenuButton } from '../ui/MenuButton'
import { OnchainBoard } from '../ui/OnchainBoard'
import { SubmitScore } from '../ui/SubmitScore'
import { WalletButton } from '../ui/WalletButton'
import { Settings } from './Settings'
import type { Checkpoint, ScreenPanel } from '../../types'

function Leaderboard() {
  const { board, lastRank } = useGame()
  if (!board.length) {
    return <p className="empty">No tales yet. Survive as long as you can.</p>
  }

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

function Heroes() {
  const classId = useGame((s) => s.classId)
  const setClass = useGame((s) => s.setClass)
  const records = useGame((s) => s.records)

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
            src={spriteUrl(`portrait-${hero.model}`)}
            alt=""
            draggable={false}
          />
          <strong>{hero.name}</strong>
          <small className="trait">{hero.traitText}</small>
          <small>{hero.description}</small>
          {records[id] && (
            <small className="best">
              Best {formatTime(records[id].time)} · {records[id].kills} slain ·{' '}
              {STAGES[records[id].stage].name}
            </small>
          )}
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

const PANEL_TITLES: Record<ScreenPanel, string> = {
  heroes: 'Choose your hero',
  hall: 'Hall of fame',
  chain: 'On-chain hall',
  options: 'Options',
}

const SILHOUETTES: [string, string, string, string][] = [
  ['knight', '4%', '15rem', '0s'],
  ['archer', '36%', '12rem', '-2s'],
  ['wizard', '62%', '14rem', '-4s'],
]

const continueLabel = ({ stage, time, level }: Checkpoint) =>
  `Continue · ${STAGES[stage].name}, ${formatTime(time)}, Lv ${level}`

function Menu() {
  const [panel, setPanel] = useState<ScreenPanel | null>(null)
  const classId = useGame((s) => s.classId)
  const checkpoint = useGame((s) => s.checkpoint)
  const open = (name: ScreenPanel) => setPanel((now) => (now === name ? null : name))
  const panelButtons: [ScreenPanel, string][] = [
    ['heroes', `Hero · ${CLASSES[classId].name}`],
    ['hall', 'Hall of fame'],
    ['chain', 'On-chain hall'],
    ['options', 'Options'],
  ]

  return (
    <motion.div className="overlay menu" {...FADE}>
      <div className="menu-backdrop" aria-hidden="true">
        {SILHOUETTES.map(([model, left, size, delay]) => {
          const mask = `url(${spriteUrl(`portrait-${model}`)})`
          return (
            <i
              key={model}
              className="silhouette"
              style={{
                left,
                width: size,
                height: size,
                animationDelay: delay,
                maskImage: mask,
                WebkitMaskImage: mask,
              }}
            />
          )
        })}
        <MenuFx paused={!!panel} />
      </div>

      <header className="logo">
        <small>~ a tale of steel and sorcery ~</small>
        <h1>
          <span className="logo-a">Three</span>
          <span className="logo-b">Learn</span>
        </h1>
        <h2>Survivors!</h2>
      </header>

      <nav className="menu-nav">
        <MenuButton label="Play" onClick={startRun} primary />
        {checkpoint && <MenuButton label={continueLabel(checkpoint)} onClick={resumeRun} />}
        {panelButtons.map(([name, label]) => (
          <MenuButton key={name} label={label} onClick={() => open(name)} />
        ))}
        <WalletButton />
      </nav>

      <p className="controls">
        WASD, arrows or a gamepad to move · weapons strike on their own · 1-3 pick a card · Esc
        pauses · M mutes
      </p>

      <AnimatePresence>
        {panel && (
          <motion.div className="menu-modal" onClick={() => setPanel(null)} {...FADE}>
            <section className="panel" onClick={(event) => event.stopPropagation()}>
              <h3>{PANEL_TITLES[panel]}</h3>
              {panel === 'heroes' && <Heroes />}
              {panel === 'hall' && <Leaderboard />}
              {panel === 'chain' && <OnchainBoard />}
              {panel === 'options' && <Settings />}
              <div className="actions">
                <motion.button onClick={() => setPanel(null)} {...PRESS}>
                  Back
                </motion.button>
              </div>
            </section>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

function Build() {
  const levels = useGame((s) => s.levels)
  const stats = playerStats(levels)
  const percent = (value: number) => `${value >= 1 ? '+' : ''}${Math.round((value - 1) * 100)}%`
  const rows: [string, string][] = [
    ['Damage', percent(stats.damage)],
    ['Cooldown', percent(stats.cooldown)],
    ['Move speed', percent(stats.speed)],
    ['Pickup range', percent(stats.magnet)],
    ['Max health', percent(stats.maxHp)],
    ['XP gain', percent(stats.xpGain)],
    ['Area', percent(stats.area)],
    ['Damage taken', percent(stats.armor)],
    ['Regeneration', percent(stats.regen)],
  ]

  return (
    <section className="panel build">
      <h3>Your build</h3>
      <div className="build-grid">
        <ul>
          {[...owned(levels, 'weapon'), ...owned(levels, 'item')].map(({ id, def, level }) => {
            const info = slotInfo(def, level, levels)
            return (
              <li key={id}>
                <Icon icon={def.icon} />
                <span>
                  <strong>{info.name}</strong> <small>{info.level}</small>
                  <small>{info.lines.join(' · ')}</small>
                </span>
              </li>
            )
          })}
        </ul>
        <dl>
          {rows.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

function Pause() {
  const togglePause = useGame((s) => s.togglePause)

  return (
    <motion.div className="overlay" {...FADE}>
      <h1 className="scroll-title">Paused</h1>
      <p>Press Esc or P to resume.</p>
      <div className="pause-panels">
        <Build />
        <section className="panel">
          <Settings />
        </section>
      </div>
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

function Summary() {
  const summary = useGame((s) => s.summary)
  if (!summary) {
    return null
  }
  const rows = Object.entries(summary.damage)
    .filter(([id]) => UPGRADES[id])
    .sort((a, b) => b[1] - a[1])
  const total = rows.reduce((sum, [, amount]) => sum + amount, 0) || 1

  return (
    <section className="panel summary">
      <h3>The last stand</h3>
      {summary.by && <p>Felled by {summary.by}</p>}
      <ul className="damage-rows">
        {rows.map(([id, amount]) => (
          <li key={id}>
            <Icon icon={UPGRADES[id].icon} />
            <span>{UPGRADES[id].name}</span>
            <span className="damage-bar">
              <span style={{ width: `${(amount / rows[0][1]) * 100}%` }} />
            </span>
            <span>
              {Math.round(amount)} ({Math.round((amount / total) * 100)}%)
            </span>
          </li>
        ))}
      </ul>
    </section>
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
      <Summary />
      <SubmitScore score={{ time, kills, level }} />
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
