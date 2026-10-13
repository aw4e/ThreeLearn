import { useEffect } from 'react'
import { Cards } from './components/Cards'
import { BossArrow } from './components/BossArrow'
import { Hints } from './components/Hints'
import { Hud } from './components/Hud'
import { Joystick } from './components/Joystick'
import { PerfOverlay } from './components/PerfOverlay'
import { Scene } from './components/Scene'
import { StageBanner } from './components/StageBanner'
import { Screens } from './components/Screens'
import { bindInput, isTouch } from './game/input'
import { bindMusic } from './game/music'
import { useGame } from './game/store'

const PAUSE_KEYS = ['Escape', 'KeyP']

// Esc or P toggles pause, M mutes, and losing focus pauses a running game
function bindPause() {
  const onKey = (event: KeyboardEvent) => {
    if (event.code === 'KeyM' && !event.repeat) useGame.getState().toggleMute()
    if (PAUSE_KEYS.includes(event.code) && !event.repeat) {
      useGame.getState().togglePause()
    }
  }
  const onBlur = () => {
    if (useGame.getState().status === 'playing') useGame.getState().togglePause()
  }
  window.addEventListener('keydown', onKey)
  window.addEventListener('blur', onBlur)
  return () => {
    window.removeEventListener('keydown', onKey)
    window.removeEventListener('blur', onBlur)
  }
}

export default function App() {
  useEffect(bindInput, [])
  useEffect(bindPause, [])
  useEffect(bindMusic, [])

  return (
    <>
      <Scene />
      {isTouch && <Joystick />}
      <Hud />
      <Hints />
      <StageBanner />
      <BossArrow />
      <Cards />
      <PerfOverlay />
      <Screens />
    </>
  )
}
