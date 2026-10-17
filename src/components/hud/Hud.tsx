import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { motion } from 'framer-motion'
import { CLASSES } from '../../data/classes'
import { STAGES } from '../../data/stages'
import { xpToNext } from '../../config/game'
import { isTouch } from '../../platform/input'
import { useGame } from '../../game/store'
import { maxHpOf, maxShieldOf, owned, slotInfo } from '../../game/upgrades'
import { formatTime } from '../../lib/math'
import { Icon } from '../ui/Icon'
import { spriteUrl } from '../../lib/sprite'
import type { BarProps, BarVariant, SlotsProps } from '../../types'

const FROM_LEFT = { originX: 0 }

const BAR_LABELS: Record<BarVariant, string> = {
  hp: 'Health',
  xp: 'Experience',
  boss: 'Boss health',
}

function Bar({ value, variant, shield }: BarProps) {
  return (
    <div
      className="bar"
      role="progressbar"
      aria-label={BAR_LABELS[variant]}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(Math.max(0, Math.min(1, value)) * 100)}
    >
      <motion.div className={`bar-fill ${variant}`} style={FROM_LEFT} animate={{ scaleX: value }} />
      {shield !== undefined && (
        <motion.div className="bar-fill shield" style={FROM_LEFT} animate={{ scaleX: shield }} />
      )}
    </div>
  )
}

function Portrait() {
  const model = CLASSES[useGame((s) => s.classId)].model
  return (
    <div className="portrait-frame">
      <img src={spriteUrl(`portrait-${model}`)} alt="" draggable={false} />
    </div>
  )
}

// health changes a little on every regeneration step; rounding what the bar reads keeps it from
// re-rendering sixty times a second
const step = (value: number) => Math.round(value * 4) / 4

function HealthBar() {
  const hp = useGame((s) => step(s.hp))
  const shield = useGame((s) => step(s.shield))
  const levels = useGame((s) => s.levels)
  const max = maxHpOf(levels)

  return (
    <div className="hp-row">
      <span className="bar-tag">HP</span>
      <div className="bar-wrap">
        <Bar
          value={hp / max}
          variant="hp"
          shield={maxShieldOf(levels) > 0 ? Math.min(1, shield / max) : undefined}
        />
        <span className="bar-text">
          {Math.ceil(hp)}/{Math.round(max)}
        </span>
      </div>
    </div>
  )
}

function XpBar() {
  const xp = useGame((s) => s.xp)
  const level = useGame((s) => s.level)
  return (
    <div className="xp-top">
      <Bar value={xp / xpToNext(level)} variant="xp" />
    </div>
  )
}

function LevelTag() {
  const level = useGame((s) => s.level)
  return (
    <span className="level-tag" aria-label={`Level ${level}`}>
      LV: {level}
    </span>
  )
}

function Slots({ kind }: SlotsProps) {
  const levels = useGame((s) => s.levels)
  return (
    <div className="slots">
      {owned(levels, kind).map(({ id, def, level }) => {
        const info = slotInfo(def, level, levels)
        return (
          <div
            key={id}
            className="slot"
            tabIndex={0}
            aria-label={`${info.name}, ${info.level}. ${info.description}`}
          >
            <Icon icon={def.icon} />
            <small>LV {level}</small>
            <div className="tip" role="tooltip">
              <h3>{info.name}</h3>
              <span className="tip-level">{info.level}</span>
              <p>{info.description}</p>
              <p className="tip-stats">{info.lines.join(' · ')}</p>
              {info.perks.map((perk) => (
                <p key={perk} className="tip-perk">
                  ✦ {perk}
                </p>
              ))}
              {info.next && <p className="tip-next">Next: {info.next}</p>}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Corner() {
  const kills = useGame((s) => s.kills)
  const muted = useGame((s) => s.muted)
  return (
    <span className="kills">
      <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span> <span aria-hidden="true">💀</span>{' '}
      {kills}
    </span>
  )
}

function Clock() {
  const time = useGame((s) => s.time)
  const stage = useGame((s) => s.stage)
  return (
    <span className="timer">
      <small>
        {STAGES[stage].icon} {STAGES[stage].name}
      </small>
      <strong>{formatTime(time)}</strong>
    </span>
  )
}

function BossBar() {
  const boss = useGame((s) => s.boss)
  const stage = useGame((s) => s.stage)
  if (boss === null) {
    return null
  }

  return (
    <div className="boss-hud">
      <span>BOSS</span>
      <Bar value={boss} variant="boss" />
      {stage < STAGES.length - 1 && <small>Defeat it to reach the next stage</small>}
    </div>
  )
}

function HurtFlash() {
  const hp = useGame((s) => Math.ceil(s.hp + s.shield))
  const calm = useGame((s) => s.reduceEffects)
  const last = useRef({ hp, at: 0 })
  const [pulse, setPulse] = useState(0)

  useEffect(() => {
    const now = performance.now()
    if (hp < last.current.hp && now - last.current.at > 200) {
      last.current.at = now
      setPulse((p) => p + 1)
    }
    last.current.hp = hp
  }, [hp])

  if (!pulse || calm) {
    return null
  }
  return (
    <motion.div
      key={pulse}
      className="hurt"
      initial={{ opacity: 0.5 }}
      animate={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
    />
  )
}

function PauseButton() {
  const playing = useGame((s) => s.status === 'playing')
  const togglePause = useGame((s) => s.togglePause)
  if (!isTouch || !playing) {
    return null
  }

  return (
    <button className="pause-btn" onClick={togglePause}>
      ⏸
    </button>
  )
}

export function Hud() {
  const inMenu = useGame((s) => s.status === 'menu')
  const scale = useGame((s) => s.hudScale)
  if (inMenu) {
    return null
  }

  return (
    <div className="hud" style={{ '--hud-scale': scale } as CSSProperties}>
      <XpBar />
      <div className="hud-player">
        <Portrait />
        <div className="hud-stats">
          <HealthBar />
          <Slots kind="weapon" />
          <Slots kind="item" />
        </div>
      </div>
      <LevelTag />
      <Corner />
      <BossBar />
      <HurtFlash />
      <PauseButton />
      <Clock />
    </div>
  )
}
