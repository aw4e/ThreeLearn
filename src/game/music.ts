import { output } from './audio'
import { useGame } from './store'

// A loop made on the fly: a held drone, lute-like plucks walking up and down a scale and,
// from the second stage on, a frame drum. A boss makes it faster and heavier. Each stage
// has its own mode and root note.
const MODES = [
  { root: 146.83, scale: [0, 2, 3, 5, 7, 9, 10] }, // dorian
  { root: 164.81, scale: [0, 1, 3, 5, 7, 8, 10] }, // phrygian
  { root: 110, scale: [0, 2, 3, 5, 7, 8, 11] }, // harmonic minor
  { root: 130.81, scale: [0, 2, 4, 7, 9] }, // pentatonic, cold and open
  { root: 123.47, scale: [0, 1, 4, 5, 7, 8, 10] }, // phrygian dominant, hot
  { root: 98, scale: [0, 2, 3, 5, 6, 8, 9, 11] }, // diminished, uneasy
  { root: 87.31, scale: [0, 1, 3, 4, 6, 7, 9, 10] }, // octatonic, grand and dark
]
const TEMPO = { calm: 84, boss: 112 }
const LEVEL = 0.5
const LOOKAHEAD = 0.25
const BAR = 16

let music: GainNode | null = null
let timer = 0
let nextAt = 0
let step = 0
let degree = 4
let wasBoss = false

const freq = (root: number, scale: number[], degree: number) => {
  const octave = Math.floor(degree / scale.length)
  const note = scale[((degree % scale.length) + scale.length) % scale.length]
  return root * 2 ** (octave + note / 12)
}

function envelope(ctx: AudioContext, wave: OscillatorType, hz: number, at: number, length: number, volume: number, attack = 0.01) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = wave
  osc.frequency.value = hz
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(volume, at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  osc.connect(gain).connect(music!)
  osc.start(at)
  osc.stop(at + length + 0.05)
}

function thump(ctx: AudioContext, at: number, volume: number) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.frequency.setValueAtTime(95, at)
  osc.frequency.exponentialRampToValueAtTime(42, at + 0.16)
  gain.gain.setValueAtTime(volume, at)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.22)
  osc.connect(gain).connect(music!)
  osc.start(at)
  osc.stop(at + 0.25)
}

function playStep(ctx: AudioContext, at: number, stepLength: number) {
  const { stage, boss } = useGame.getState()
  const { root, scale } = MODES[stage % MODES.length]
  const tense = boss !== null

  if (step % BAR === 0) {
    const length = stepLength * BAR
    envelope(ctx, 'sine', root / 2, at, length, tense ? 0.14 : 0.1, 0.8)
    envelope(ctx, 'triangle', root * 0.75, at, length, 0.05, 1.2)
    if (tense) envelope(ctx, 'sawtooth', root / 4, at, length, 0.04, 0.5)
  }

  if (Math.random() < (step % 2 === 0 ? 0.7 : 0.35)) {
    degree = Math.min(11, Math.max(0, degree + Math.floor(Math.random() * 5) - 2))
    envelope(ctx, 'triangle', freq(root * 2, scale, degree), at, 0.55, 0.12)
    envelope(ctx, 'sine', freq(root * 4, scale, degree), at, 0.25, 0.03)
  }

  if ((stage >= 1 || tense) && step % 4 === 0) thump(ctx, at, tense ? 0.32 : 0.2)
  if (tense && step % 4 === 2) thump(ctx, at, 0.14)
  step++
}

function schedule() {
  const { ctx } = output()
  const stepLength = 60 / (wasBoss ? TEMPO.boss : TEMPO.calm) / 2
  if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.05
  while (nextAt < ctx.currentTime + LOOKAHEAD) {
    playStep(ctx, nextAt, stepLength)
    nextAt += stepLength
  }
}

// Plays while a run is going, softer behind the cards, silent in menus and when muted
function sync() {
  const { status, muted, boss } = useGame.getState()
  const active = !muted && (status === 'playing' || status === 'choosing')
  wasBoss = boss !== null

  if (!active) {
    if (music) music.gain.setTargetAtTime(0, music.context.currentTime, 0.2)
    clearInterval(timer)
    timer = 0
    return
  }

  const { ctx, master } = output()
  if (!music) {
    music = ctx.createGain()
    music.gain.value = 0
    music.connect(master)
  }
  music.gain.setTargetAtTime(status === 'choosing' ? LEVEL * 0.4 : LEVEL, ctx.currentTime, 0.3)
  if (!timer) timer = window.setInterval(schedule, 80)
}

export function bindMusic() {
  let last = ''
  const unsubscribe = useGame.subscribe((s) => {
    const key = `${s.status}|${s.stage}|${s.boss !== null}|${s.muted}|${s.volume}`
    if (key === last) return
    last = key
    sync()
  })
  return () => {
    unsubscribe()
    clearInterval(timer)
    timer = 0
  }
}
