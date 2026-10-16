import { useEffect, useState } from 'react'
import { RESERVED_KEYS } from '../game/config'
import type { Action } from '../game/config'
import { useGame } from '../game/store'
import type { Quality } from '../game/store'

const ACTIONS: { action: Action; label: string }[] = [
  { action: 'up', label: 'Up' },
  { action: 'left', label: 'Left' },
  { action: 'down', label: 'Down' },
  { action: 'right', label: 'Right' },
]

const QUALITIES: { id: Quality; name: string }[] = [
  { id: 'auto', name: 'Auto' },
  { id: 'low', name: 'Low' },
  { id: 'medium', name: 'Medium' },
  { id: 'high', name: 'High' },
]

const label = (code: string) => code.replace(/^(Key|Digit)/, '')

export function Settings() {
  const reduceEffects = useGame((s) => s.reduceEffects)
  const toggleReduceEffects = useGame((s) => s.toggleReduceEffects)
  const showNumbers = useGame((s) => s.showNumbers)
  const toggleNumbers = useGame((s) => s.toggleNumbers)
  const shake = useGame((s) => s.shake)
  const toggleShake = useGame((s) => s.toggleShake)
  const hudScale = useGame((s) => s.hudScale)
  const setHudScale = useGame((s) => s.setHudScale)
  const quality = useGame((s) => s.quality)
  const setQuality = useGame((s) => s.setQuality)
  const volume = useGame((s) => s.volume)
  const setVolume = useGame((s) => s.setVolume)
  const keys = useGame((s) => s.keys)
  const setKey = useGame((s) => s.setKey)
  const resetKeys = useGame((s) => s.resetKeys)
  const [listening, setListening] = useState<Action | null>(null)

  // While waiting for a key, swallow it so it does not also pause, mute or move
  useEffect(() => {
    if (!listening) return
    const onKey = (event: KeyboardEvent) => {
      event.preventDefault()
      event.stopImmediatePropagation()
      if (!RESERVED_KEYS.includes(event.code)) setKey(listening, event.code)
      setListening(null)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [listening, setKey])

  return (
    <div className="settings">
      <label>
        <input type="checkbox" checked={reduceEffects} onChange={toggleReduceEffects} />{' '}
        Reduce effects (no screen shake or flashes)
      </label>
      <label>
        <input type="checkbox" checked={showNumbers} onChange={toggleNumbers} /> Damage numbers
      </label>
      <label>
        <input type="checkbox" checked={shake} onChange={toggleShake} /> Screen shake
      </label>
      <label>
        Quality{' '}
        <select value={quality} onChange={(event) => setQuality(event.target.value as Quality)}>
          {QUALITIES.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        HUD size{' '}
        <input
          type="range"
          min={0.8}
          max={1.3}
          step={0.1}
          value={hudScale}
          onChange={(event) => setHudScale(Number(event.target.value))}
        />
      </label>
      <label>
        Volume{' '}
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          onChange={(event) => setVolume(Number(event.target.value))}
        />
      </label>
      <div className="keybinds">
        {ACTIONS.map(({ action, label: name }) => (
          <button key={action} onClick={() => setListening(action)}>
            {name}: {listening === action ? 'press a key...' : label(keys[action])}
          </button>
        ))}
        <button onClick={resetKeys}>Reset</button>
      </div>
      <small>Arrow keys always work. P, M and Esc are reserved.</small>
    </div>
  )
}
