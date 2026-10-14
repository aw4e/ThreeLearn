import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { StateStorage } from 'zustand/middleware'
import { CLASSES, DEFAULT_CLASS } from '../data/classes'
import { CAMERA, CRATE, DEFAULT_KEYS, SKIP_HEAL, xpToNext } from './config'
import type { Action, Keys } from './config'
import { HEAL_CARD, maxHpOf, maxShieldOf, rollCards, setHero, withMystery } from './upgrades'
import { world } from './world'
import type { Card, Levels } from './upgrades'

type Status = 'menu' | 'playing' | 'paused' | 'choosing' | 'dead'

interface Offer {
  title: string
  cards: Card[]
  pending: Pending
}

// What caused an offer. Cards are rolled when it is shown, not when it is earned,
// so an offer waiting in the queue never shows an upgrade that is already taken.
type Pending = { title: string; kind: 'levelUp' | 'chest' | 'crate' }

export interface Score {
  time: number
  level: number
  kills: number
  hero?: string
  stage?: number
}

// The best a hero has done, shown on its card
export interface Best {
  time: number
  kills: number
  level: number
  stage: number
}

// How a run ended: what dealt the last blow and how much each weapon did
export interface Summary {
  by: string
  damage: Record<string, number>
}

// Enough of a run to pick it up again after the tab was closed. Enemies and pickups are not
// kept, the hero comes back with everything it had earned to a fresh field.
export interface Checkpoint {
  classId: string
  seed: number
  levels: Levels
  level: number
  xp: number
  time: number
  stage: number
  stageSince: number
  kills: number
  hp: number
  shield: number
  rerolls: number
}

export type Quality = 'auto' | 'low' | 'medium' | 'high'

const BOARD_SIZE = 10
const RUN_REROLLS = 2

// Writes settings to disk at most once a second. Health changes every frame while regenerating,
// and saving all of it every time would cost more than the game itself.
function throttledStorage(): StateStorage {
  if (typeof localStorage === 'undefined') return { getItem: () => null, setItem: () => {}, removeItem: () => {} }
  let pending: [string, string] | null = null
  let timer = 0
  const flush = () => {
    if (pending) localStorage.setItem(pending[0], pending[1])
    pending = null
    timer = 0
  }
  window.addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush())
  return {
    getItem: (name) => localStorage.getItem(name),
    setItem: (name, value) => {
      pending = [name, value]
      timer ||= window.setTimeout(flush, 1000)
    },
    removeItem: (name) => localStorage.removeItem(name),
  }
}

// Starts reduced effects on for players whose system asks for less motion
const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Longest survival first, kills break ties
const byBest = (a: Score, b: Score) => b.time - a.time || b.kills - a.kills

interface GameStore {
  status: Status
  classId: string
  setClass: (id: string) => void
  stage: number
  stageSince: number
  rerolls: number
  fov: number
  keys: Keys
  board: Score[]
  muted: boolean
  volume: number
  reduceEffects: boolean
  hintsSeen: boolean
  showNumbers: boolean
  shake: boolean
  hudScale: number
  quality: Quality
  // The tier auto quality has settled on, 0 to 2, lowered while the frame rate stays low
  autoTier: number
  records: Record<string, Best>
  checkpoint: Checkpoint | null
  summary: Summary | null
  lastRank: number | null
  seed: number
  kills: number
  boss: number | null
  hp: number
  shield: number
  xp: number
  level: number
  time: number
  levels: Levels
  offer: Offer | null
  queue: Pending[]
  start: (seed: number) => void
  toMenu: () => void
  nextStage: () => void
  reroll: () => void
  setFov: (fov: number) => void
  setKey: (action: Action, code: string) => void
  resetKeys: () => void
  setClock: (time: number, kills: number) => void
  setBoss: (ratio: number | null) => void
  togglePause: () => void
  toggleMute: () => void
  setVolume: (volume: number) => void
  toggleReduceEffects: () => void
  toggleNumbers: () => void
  toggleShake: () => void
  setHudScale: (scale: number) => void
  setQuality: (quality: Quality) => void
  dropTier: () => void
  skip: () => void
  saveCheckpoint: () => void
  resume: () => void
  markHintsSeen: () => void
  hurt: (amount: number) => void
  heal: (amount: number) => void
  rechargeShield: (amount: number) => void
  gainXp: (amount: number) => void
  openChest: () => void
  openCrate: () => void
  choose: (card: Card) => void
}

const freshRun = (seed = 0, classId = DEFAULT_CLASS) => {
  // Every hero starts with its weapon and the Loadstone that pulls gems in
  const levels: Levels = { [CLASSES[classId].start]: 1, magnet: 1 }
  return {
  seed,
  status: 'playing' as Status,
  stage: 0,
  stageSince: 0,
  rerolls: RUN_REROLLS,
  lastRank: null as number | null,
  kills: 0,
  boss: null as number | null,
  // A hero with less health than the base starts full, not above its own maximum
  hp: maxHpOf(levels),
  shield: 0,
  xp: 0,
  level: 1,
  time: 0,
  levels,
  offer: null as Offer | null,
  queue: [] as Pending[],
  summary: null as Summary | null,
  }
}

// Null when everything is maxed and there is nothing to offer
function buildOffer(pending: Pending, levels: Levels, classId: string): Offer | null {
  const { title, kind } = pending
  if (kind === 'crate') {
    const cards = [HEAL_CARD, ...withMystery(rollCards(levels, 2, classId))]
    return { title, cards, pending }
  }
  const cards = withMystery(rollCards(levels, 3, classId))
  return cards.length ? { title, cards, pending } : null
}

const healed = (hp: number, levels: Levels) => {
  const max = maxHpOf(levels)
  return Math.min(max, hp + max * CRATE.healAmount)
}

// Shows the offer now, or queues it behind the one the player is still choosing
function show(state: GameStore, pending: Pending) {
  if (state.offer) return { queue: [...state.queue, pending] }

  const offer = buildOffer(pending, state.levels, state.classId)
  if (offer) return { status: 'choosing' as Status, offer }

  // A chest with nothing left to give heals instead
  return pending.kind === 'chest' ? { hp: healed(state.hp, state.levels) } : {}
}

// After a pick: the next waiting offer that still has cards, or back to playing
function afterPick(queue: Pending[], levels: Levels, classId: string) {
  const rest = [...queue]
  while (rest.length) {
    const offer = buildOffer(rest.shift()!, levels, classId)
    if (offer) return { offer, queue: rest, status: 'choosing' as Status }
  }
  return { offer: null, queue: rest, status: 'playing' as Status }
}

// Run state for the HUD lives here, entities stay in world.ts
export const useGame = create<GameStore>()(
  persist(
    (set) => ({
      ...freshRun(),
      status: 'menu',
      classId: DEFAULT_CLASS,
      setClass: (classId) => {
        setHero(classId)
        set({ classId })
      },
      board: [],
      muted: false,
      volume: 0.8,
      fov: CAMERA.fov,
      keys: DEFAULT_KEYS,
      reduceEffects: prefersReducedMotion(),
      hintsSeen: false,
      showNumbers: true,
      shake: true,
      hudScale: 1,
      quality: 'auto' as Quality,
      autoTier: 2,
      records: {},
      checkpoint: null,

      start: (seed) => {
        setHero(useGame.getState().classId)
        set((state) => freshRun(seed, state.classId))
      },

      toMenu: () => set({ status: 'menu' }),

      nextStage: () =>
        set((state) => ({ stage: state.stage + 1, stageSince: state.time })),

      // Rolls the same kind of offer again, a few times per run
      reroll: () =>
        set((state) => {
          if (!state.offer || state.rerolls <= 0) return {}
          const offer = buildOffer(state.offer.pending, state.levels, state.classId)
          return offer ? { offer, rerolls: state.rerolls - 1 } : {}
        }),

      setFov: (fov) => set({ fov }),

      // A key that is already taken swaps places with the one being changed
      setKey: (action, code) =>
        set((state) => {
          const keys = { ...state.keys }
          const taken = (Object.keys(keys) as Action[]).find((a) => keys[a] === code)
          if (taken) keys[taken] = keys[action]
          keys[action] = code
          return { keys }
        }),

      resetKeys: () => set({ keys: DEFAULT_KEYS }),

      setClock: (time, kills) => set({ time, kills }),

      setBoss: (boss) => set({ boss }),

      toggleMute: () => set((state) => ({ muted: !state.muted })),

      setVolume: (volume) => set({ volume }),

      toggleReduceEffects: () =>
        set((state) => ({ reduceEffects: !state.reduceEffects })),

      toggleNumbers: () => set((state) => ({ showNumbers: !state.showNumbers })),

      toggleShake: () => set((state) => ({ shake: !state.shake })),

      setHudScale: (hudScale) => set({ hudScale }),

      setQuality: (quality) => set({ quality, autoTier: 2 }),

      dropTier: () => set((state) => ({ autoTier: Math.max(0, state.autoTier - 1) })),

      markHintsSeen: () => set({ hintsSeen: true }),

      // Gives up the offer for a little health
      skip: () =>
        set((state) => ({
          hp: Math.min(maxHpOf(state.levels), state.hp + maxHpOf(state.levels) * SKIP_HEAL),
          ...afterPick(state.queue, state.levels, state.classId),
        })),

      saveCheckpoint: () =>
        set((state) => {
          if (state.status !== 'playing' && state.status !== 'choosing') return {}
          const { classId, seed, levels, level, xp, time, stage, stageSince, kills, hp, shield, rerolls } = state
          return { checkpoint: { classId, seed, levels, level, xp, time, stage, stageSince, kills, hp, shield, rerolls } }
        }),

      resume: () => {
        const cp = useGame.getState().checkpoint
        if (!cp) return
        setHero(cp.classId)
        set({ ...freshRun(cp.seed, cp.classId), ...cp, classId: cp.classId })
      },

      togglePause: () =>
        set((state) => {
          if (state.status === 'playing') return { status: 'paused' }
          if (state.status === 'paused') return { status: 'playing' }
          return {}
        }),

      hurt: (amount) =>
        set((state) => {
          if (state.status !== 'playing') return {}

          // The shield soaks damage first, only what is left reaches health
          const absorbed = Math.min(state.shield, amount)
          const shield = state.shield - absorbed
          const hp = Math.max(0, state.hp - (amount - absorbed))
          if (hp > 0) return { hp, shield }

          const score = { time: state.time, level: state.level, kills: world.kills, hero: state.classId, stage: state.stage }
          const board = [...state.board, score].sort(byBest)
          const best = state.records[state.classId]
          const better = !best || byBest(score, best) < 0
          return {
            hp,
            status: 'dead',
            checkpoint: null,
            summary: { by: world.lastHitBy, damage: { ...world.damageBy } },
            records: better
              ? { ...state.records, [state.classId]: { time: score.time, kills: score.kills, level: score.level, stage: state.stage } }
              : state.records,
            board: board.slice(0, BOARD_SIZE),
            lastRank: board.indexOf(score) < BOARD_SIZE ? board.indexOf(score) : null,
          }
        }),

      heal: (amount) =>
        set((state) => ({
          hp: Math.min(maxHpOf(state.levels), state.hp + amount),
        })),

      rechargeShield: (amount) =>
        set((state) => ({
          shield: Math.min(maxShieldOf(state.levels), state.shield + amount),
        })),

      gainXp: (amount) =>
        set((state) => {
          const xp = state.xp + amount
          const needed = xpToNext(state.level)
          if (xp < needed) return { xp }
          return {
            xp: xp - needed,
            level: state.level + 1,
            ...show(state, { title: 'Level Up!', kind: 'levelUp' }),
          }
        }),

      openChest: () => set((state) => show(state, { title: 'Treasure!', kind: 'chest' })),

      // One heal card next to two random upgrades
      openCrate: () => set((state) => show(state, { title: 'Crate!', kind: 'crate' })),

      choose: (picked) =>
        set((state) => {
          const card = picked.kind === 'random' ? rollCards(state.levels, 1, state.classId)[0] : picked
          if (!card) return afterPick(state.queue, state.levels, state.classId)
          if (card.kind === 'heal') {
            return { hp: healed(state.hp, state.levels), ...afterPick(state.queue, state.levels, state.classId) }
          }
          const levels = { ...state.levels, [card.id]: card.level }
          const bonusHp = maxHpOf(levels) - maxHpOf(state.levels)
          const shield = state.shield + maxShieldOf(levels) - maxShieldOf(state.levels)
          return { levels, hp: state.hp + bonusHp, shield, ...afterPick(state.queue, levels, state.classId) }
        }),
    }),
    { name: 'threelearn', storage: createJSONStorage(throttledStorage), partialize: (state) => ({
        board: state.board,
        classId: state.classId,
        muted: state.muted,
        volume: state.volume,
        fov: state.fov,
        keys: state.keys,
        reduceEffects: state.reduceEffects,
        hintsSeen: state.hintsSeen,
        showNumbers: state.showNumbers,
        shake: state.shake,
        hudScale: state.hudScale,
        quality: state.quality,
        records: state.records,
        checkpoint: state.checkpoint,
      }),
    },
  ),
)
