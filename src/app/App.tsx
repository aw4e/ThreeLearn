import { useEffect } from 'react'
import { Cards } from '../components/screens/Cards'
import { DamageNumbers } from '../components/hud/DamageNumbers'
import { EdgeMarkers } from '../components/hud/EdgeMarkers'
import { Hints } from '../components/hud/Hints'
import { Hud } from '../components/hud/Hud'
import { Joystick } from '../components/hud/Joystick'
import { PerfOverlay } from '../components/hud/PerfOverlay'
import { Scene } from '../components/scene/Scene'
import { StageBanner } from '../components/hud/StageBanner'
import { Screens } from '../components/screens/Screens'
import { CLASSES } from '../data/classes'
import { UPGRADES } from '../data/upgrades'
import { HEAL_CARD, RANDOM_CARD } from '../game/upgrades'
import { bindGamepad } from '../platform/gamepad'
import { bindInput, isTouch } from '../platform/input'
import { bindMusic } from '../platform/music'
import { preloadIcons } from '../platform/preload'
import { useGame } from '../game/store'

const PAUSE_KEYS = ['Escape', 'KeyP']

function bindPause() {
  const onKey = (event: KeyboardEvent) => {
    if (event.code === 'KeyM' && !event.repeat) {
      useGame.getState().toggleMute()
    }
    if (PAUSE_KEYS.includes(event.code) && !event.repeat) {
      useGame.getState().togglePause()
    }
  }
  const onBlur = () => {
    if (useGame.getState().status === 'playing') {
      useGame.getState().togglePause()
    }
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
  useEffect(bindGamepad, [])
  useEffect(bindMusic, [])
  useEffect(() => {
    preloadIcons([
      ...Object.values(UPGRADES).map((upgrade) => upgrade.icon),
      ...Object.values(CLASSES).map((hero) => hero.icon),
      HEAL_CARD.icon,
      RANDOM_CARD.icon,
    ])
  }, [])

  return (
    <>
      <Scene />
      {isTouch && <Joystick />}
      <Hud />
      <Hints />
      <StageBanner />
      <EdgeMarkers />
      <DamageNumbers />
      <Cards />
      <PerfOverlay />
      <Screens />
    </>
  )
}
