import { useEffect, useState } from 'react'
import { RESERVED_KEYS } from '../../config/game'
import { useGame } from '../../game/store'
import type { Action, Quality, SliderProps, ToggleProps } from '../../types'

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

function Toggle({ label: text, checked, onChange }: ToggleProps) {
  return (
    <label>
      <input type="checkbox" checked={checked} onChange={onChange} /> {text}
    </label>
  )
}

function Slider({ label: text, min, max, step, value, onChange }: SliderProps) {
  return (
    <label>
      {text}{' '}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}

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
  const musicVolume = useGame((s) => s.musicVolume)
  const setMusicVolume = useGame((s) => s.setMusicVolume)
  const keys = useGame((s) => s.keys)
  const setKey = useGame((s) => s.setKey)
  const resetKeys = useGame((s) => s.resetKeys)
  const [listening, setListening] = useState<Action | null>(null)

  useEffect(() => {
    if (!listening) {
      return
    }
    const onKey = (event: KeyboardEvent) => {
      event.preventDefault()
      event.stopImmediatePropagation()
      if (!RESERVED_KEYS.includes(event.code)) {
        setKey(listening, event.code)
      }
      setListening(null)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [listening, setKey])

  return (
    <div className="settings">
      <Toggle
        label="Reduce effects (no screen shake or flashes)"
        checked={reduceEffects}
        onChange={toggleReduceEffects}
      />
      <Toggle label="Damage numbers" checked={showNumbers} onChange={toggleNumbers} />
      <Toggle label="Screen shake" checked={shake} onChange={toggleShake} />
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
      <Slider
        label="HUD size"
        min={0.8}
        max={1.3}
        step={0.1}
        value={hudScale}
        onChange={setHudScale}
      />
      <Slider label="Volume" min={0} max={1} step={0.05} value={volume} onChange={setVolume} />
      <Slider
        label="Music"
        min={0}
        max={1}
        step={0.05}
        value={musicVolume}
        onChange={setMusicVolume}
      />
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
