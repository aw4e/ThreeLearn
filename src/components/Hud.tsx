import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { motion } from 'framer-motion'
import { CLASSES } from '../data/classes'
import { STAGES } from '../data/stages'
import { xpToNext } from '../game/config'
import { isTouch } from '../game/input'
import { useGame } from '../game/store'
import { maxHpOf, maxShieldOf, owned, slotInfo } from '../game/upgrades'
import { formatTime } from '../game/utils'
import { Icon } from './Icon'

const FROM_LEFT = { originX: 0 }

// A shield value paints a blue layer over the fill, as wide as the shield is big
function Bar({
  value,
  variant,
  shield,
}: {
  value: number
  variant: 'hp' | 'xp' | 'boss'
  shield?: number
}) {
  const label = { hp: 'Health', xp: 'Experience', boss: 'Boss health' }[variant]
  return (
    <div
      className="bar"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(Math.max(0, Math.min(1, value)) * 100)}
    >
      <motion.div
        className={`bar-fill ${variant}`}
        style={FROM_LEFT}
        animate={{ scaleX: value }}
      />
      {shield !== undefined && (
        <motion.div
          className="bar-fill shield"
          style={FROM_LEFT}
          animate={{ scaleX: shield }}
        />
      )}
    </div>
  )
}

// Every piece below subscribes to just what it shows. Health changes every frame while
// regenerating, and that should not redraw the timer, the slots and everything else.
function Portrait() {
  const model = CLASSES[useGame((s) => s.classId)].model
  return (
    <div className="portrait-frame">
      <img src={`${import.meta.env.BASE_URL}sprites/portrait-${model}.png`} alt="" draggable={false} />
    </div>
  )
}

function HealthBar() {
  const hp = useGame((s) => s.hp)
  const shield = useGame((s) => s.shield)
  const levels = useGame((s) => s.levels)
  const max = maxHpOf(levels)

  return (
    <div className="bar-row hp-row">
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

function Slots({ kind }: { kind: 'weapon' | 'item' }) {
  const levels = useGame((s) => s.levels)
  return (
    <div className="slots">
      {owned(levels, kind).map(({ id, def, level }) => {
        const info = slotInfo(def, level, levels)
        return (
          <div key={id} className="slot" tabIndex={0} aria-label={`${info.name}, ${info.level}. ${info.description}`}>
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
      <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span> <span aria-hidden="true">💀</span> {kills}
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
  if (boss === null) return null

  return (
    <div className="boss-hud">
      <span>BOSS</span>
      <Bar value={boss} variant="boss" />
      {stage < STAGES.length - 1 && <small>Defeat it to reach the next stage</small>}
    </div>
  )
}

// Red edge flash when health drops, at most five times a second
function HurtFlash() {
  const hp = useGame((s) => s.hp + s.shield)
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

  if (!pulse || calm) return null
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
  if (!isTouch || !playing) return null

  return (
    <button className="pause-btn" onClick={togglePause}>
      ⏸
    </button>
  )
}

export function Hud() {
  const inMenu = useGame((s) => s.status === 'menu')
  const scale = useGame((s) => s.hudScale)
  if (inMenu) return null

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
