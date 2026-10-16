import { useGame } from './store'

type Wave = OscillatorType

export type Sound =
  | 'shoot'
  | 'hit'
  | 'kill'
  | 'gem'
  | 'levelUp'
  | 'hurt'
  | 'crate'
  | 'chest'
  | 'select'
  | 'boss'
  | 'bossDeath'
  | 'stage'
  | 'death'
  | 'whistle'
  | 'boom'
  | 'zap'
  | 'frost'
  | 'bash'
  | 'plant'
  | 'ricochet'
  | 'swing'
  | 'awaken'

const VOLUME = 0.4

let context: AudioContext | null = null
let master: GainNode
let noiseBuffer: AudioBuffer

// Created on the first sound, which always follows a click on Play
function ensureContext() {
  if (!context) {
    context = new AudioContext()
    master = context.createGain()
    master.gain.value = VOLUME
    master.connect(context.destination)

    noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  master.gain.value = VOLUME * useGame.getState().volume
  if (context.state === 'suspended') void context.resume()
  return context
}

// For the music, which shares the context and the master volume
export function output() {
  return { ctx: ensureContext(), master }
}

// Pitch slides from start to end over the duration with a quick fade out
function tone(start: number, end: number, length: number, wave: Wave, volume: number, delay = 0) {
  const ctx = ensureContext()
  const at = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = wave
  osc.frequency.setValueAtTime(start, at)
  osc.frequency.exponentialRampToValueAtTime(Math.max(end, 1), at + length)
  gain.gain.setValueAtTime(volume, at)
  gain.gain.exponentialRampToValueAtTime(0.001, at + length)

  osc.connect(gain).connect(master)
  osc.start(at)
  osc.stop(at + length)
}

// Filtered white noise for clicks, crunches and rumbles
function noise(length: number, volume: number, cutoff: number) {
  const ctx = ensureContext()
  const at = ctx.currentTime
  const source = ctx.createBufferSource()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()

  source.buffer = noiseBuffer
  filter.type = 'lowpass'
  filter.frequency.value = cutoff
  gain.gain.setValueAtTime(volume, at)
  gain.gain.exponentialRampToValueAtTime(0.001, at + length)

  source.connect(filter).connect(gain).connect(master)
  source.start(at)
  source.stop(at + length)
}

const arpeggio = (notes: number[], wave: Wave, volume: number) =>
  notes.forEach((note, i) => tone(note, note, 0.14, wave, volume, i * 0.09))

const SOUNDS: Record<Sound, { gap: number; play: () => void }> = {
  shoot: { gap: 70, play: () => tone(620, 320, 0.06, 'square', 0.05) },
  hit: { gap: 45, play: () => noise(0.04, 0.08, 1800) },
  kill: {
    gap: 35,
    play: () => {
      tone(300, 90, 0.1, 'triangle', 0.1)
      noise(0.05, 0.06, 2500)
    },
  },
  gem: { gap: 45, play: () => tone(880, 1320, 0.05, 'sine', 0.05) },
  levelUp: { gap: 0, play: () => arpeggio([523, 659, 784, 1047], 'triangle', 0.12) },
  hurt: { gap: 220, play: () => tone(140, 60, 0.18, 'sawtooth', 0.14) },
  crate: {
    gap: 0,
    play: () => {
      noise(0.14, 0.14, 900)
      tone(220, 110, 0.12, 'triangle', 0.1)
    },
  },
  chest: { gap: 0, play: () => tone(660, 990, 0.12, 'sine', 0.09) },
  select: { gap: 0, play: () => tone(520, 780, 0.09, 'sine', 0.08) },
  boss: {
    gap: 0,
    play: () => {
      tone(80, 55, 0.9, 'sawtooth', 0.18)
      tone(120, 85, 0.9, 'square', 0.07)
    },
  },
  bossDeath: {
    gap: 0,
    play: () => {
      noise(0.7, 0.22, 600)
      tone(200, 40, 0.7, 'sawtooth', 0.2)
    },
  },
  stage: { gap: 0, play: () => arpeggio([392, 523, 659, 784], 'square', 0.07) },
  death: { gap: 0, play: () => tone(300, 40, 0.9, 'sawtooth', 0.2) },
  // Lightning crackles, higher with every leap
  zap: { gap: 60, play: () => { noise(0.12, 0.1, 6000); tone(1800, 700, 0.1, 'sawtooth', 0.05) } },
  frost: { gap: 120, play: () => { noise(0.35, 0.09, 5000); tone(1400, 2200, 0.3, 'sine', 0.05) } },
  bash: { gap: 80, play: () => { noise(0.1, 0.18, 900); tone(180, 70, 0.14, 'square', 0.09) } },
  plant: { gap: 100, play: () => { noise(0.08, 0.1, 1500); tone(260, 140, 0.1, 'triangle', 0.08) } },
  ricochet: { gap: 50, play: () => tone(2400, 1500, 0.07, 'triangle', 0.05) },
  swing: { gap: 90, play: () => noise(0.12, 0.07, 2200) },
  awaken: { gap: 0, play: () => { arpeggio([392, 523, 659, 784, 1047], 'triangle', 0.1); tone(110, 220, 0.6, 'sawtooth', 0.08) } },
  // A meteor coming down, then the blast
  whistle: { gap: 0, play: () => tone(1500, 260, 0.7, 'sine', 0.07) },
  boom: {
    gap: 0,
    play: () => {
      noise(0.7, 0.3, 500)
      noise(0.25, 0.14, 3000)
      tone(150, 30, 0.6, 'sine', 0.3)
      tone(90, 28, 0.5, 'sawtooth', 0.1)
    },
  },
}

const lastPlayed: Partial<Record<Sound, number>> = {}

// Busy sounds are rate limited so a crowd of hits stays a texture, not a wall
export function sfx(sound: Sound) {
  if (useGame.getState().muted) return

  const { gap, play } = SOUNDS[sound]
  const now = performance.now()
  if (now - (lastPlayed[sound] ?? -Infinity) < gap) return

  lastPlayed[sound] = now
  play()
}
