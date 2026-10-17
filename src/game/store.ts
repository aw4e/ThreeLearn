import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { StateStorage } from 'zustand/middleware'
import { CLASSES, DEFAULT_CLASS } from '../data/classes'
import { CAMERA, CRATE, DEFAULT_KEYS, SKIP_HEAL, xpToNext } from '../config/game'
import { HEAL_CARD, maxHpOf, maxShieldOf, rollCards, setHero, withMystery } from './upgrades'
import { world } from './world'
import type {
  Action,
  CardOffer,
  Checkpoint,
  GameStatus,
  GameStore,
  Levels,
  PendingChoice,
  Quality,
  Score,
  Summary,
} from '../types'

const BOARD_SIZE = 10
const RUN_REROLLS = 2

function throttledStorage(): StateStorage {
  if (typeof localStorage === 'undefined') {
    return { getItem: () => null, setItem: () => {}, removeItem: () => {} }
  }
  let pending: [string, string] | null = null
  let timer = 0
  const flush = () => {
    if (pending) {
      localStorage.setItem(pending[0], pending[1])
    }
    pending = null
    timer = 0
  }
  window.addEventListener('pagehide', flush)
  document.addEventListener(
    'visibilitychange',
    () => document.visibilityState === 'hidden' && flush(),
  )
  return {
    getItem: (name) => localStorage.getItem(name),
    setItem: (name, value) => {
      pending = [name, value]
      timer ||= window.setTimeout(flush, 1000)
    },
    removeItem: (name) => localStorage.removeItem(name),
  }
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const byBest = (a: Score, b: Score) => b.time - a.time || b.kills - a.kills

const freshRun = (seed = 0, classId = DEFAULT_CLASS) => {
  const levels: Levels = { [CLASSES[classId].start]: 1, magnet: 1 }
  return {
    seed,
    status: 'playing' as GameStatus,
    stage: 0,
    stageSince: 0,
    rerolls: RUN_REROLLS,
    lastRank: null as number | null,
    kills: 0,
    boss: null as number | null,

    hp: maxHpOf(levels),
    shield: 0,
    xp: 0,
    level: 1,
    time: 0,
    levels,
    offer: null as CardOffer | null,
    queue: [] as PendingChoice[],
    summary: null as Summary | null,
  }
}

function buildOffer(pending: PendingChoice, levels: Levels, classId: string): CardOffer | null {
  const { title, kind } = pending
  if (kind === 'crate') {
    const cards = [HEAL_CARD, ...withMystery(rollCards(levels, 2, classId))]
    return { title, cards, pending }
  }
  const cards = withMystery(rollCards(levels, 3, classId))
  return cards.length ? { title, cards, pending } : null
}

const healedBy = (hp: number, levels: Levels, share: number) => {
  const max = maxHpOf(levels)
  return Math.min(max, hp + max * share)
}

const takeCheckpoint = (state: GameStore): Checkpoint => ({
  classId: state.classId,
  seed: state.seed,
  levels: state.levels,
  level: state.level,
  xp: state.xp,
  time: state.time,
  stage: state.stage,
  stageSince: state.stageSince,
  kills: state.kills,
  hp: state.hp,
  shield: state.shield,
  rerolls: state.rerolls,
})

function recordDeath(state: GameStore, hp: number) {
  const score: Score = {
    time: state.time,
    level: state.level,
    kills: world.kills,
    hero: state.classId,
    stage: state.stage,
  }
  const board = [...state.board, score].sort(byBest)
  const rank = board.indexOf(score)
  const best = state.records[state.classId]
  const better = !best || byBest(score, best) < 0
  return {
    hp,
    status: 'dead' as GameStatus,
    checkpoint: null,
    summary: { by: world.lastHitBy, damage: { ...world.damageBy } },
    records: better
      ? {
          ...state.records,
          [state.classId]: {
            time: score.time,
            kills: score.kills,
            level: score.level,
            stage: state.stage,
          },
        }
      : state.records,
    board: board.slice(0, BOARD_SIZE),
    lastRank: rank < BOARD_SIZE ? rank : null,
  }
}

function show(state: GameStore, pending: PendingChoice) {
  if (state.offer) {
    return { queue: [...state.queue, pending] }
  }

  const offer = buildOffer(pending, state.levels, state.classId)
  if (offer) {
    return { status: 'choosing' as GameStatus, offer }
  }

  return pending.kind === 'chest' ? { hp: healedBy(state.hp, state.levels, CRATE.healAmount) } : {}
}

function afterPick(queue: PendingChoice[], levels: Levels, classId: string) {
  const rest = [...queue]
  while (rest.length) {
    const offer = buildOffer(rest.shift()!, levels, classId)
    if (offer) {
      return { offer, queue: rest, status: 'choosing' as GameStatus }
    }
  }
  return { offer: null, queue: rest, status: 'playing' as GameStatus }
}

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
      musicVolume: 0.7,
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

      nextStage: () => set((state) => ({ stage: state.stage + 1, stageSince: state.time })),

      reroll: () =>
        set((state) => {
          if (!state.offer || state.rerolls <= 0) {
            return {}
          }
          const offer = buildOffer(state.offer.pending, state.levels, state.classId)
          return offer ? { offer, rerolls: state.rerolls - 1 } : {}
        }),

      setFov: (fov) => set({ fov }),

      setKey: (action, code) =>
        set((state) => {
          const keys = { ...state.keys }
          const taken = (Object.keys(keys) as Action[]).find((a) => keys[a] === code)
          if (taken) {
            keys[taken] = keys[action]
          }
          keys[action] = code
          return { keys }
        }),

      resetKeys: () => set({ keys: DEFAULT_KEYS }),

      setClock: (time, kills) => set({ time, kills }),

      setBoss: (boss) => set({ boss }),

      toggleMute: () => set((state) => ({ muted: !state.muted })),

      setVolume: (volume) => set({ volume }),

      setMusicVolume: (musicVolume) => set({ musicVolume }),

      toggleReduceEffects: () => set((state) => ({ reduceEffects: !state.reduceEffects })),

      toggleNumbers: () => set((state) => ({ showNumbers: !state.showNumbers })),

      toggleShake: () => set((state) => ({ shake: !state.shake })),

      setHudScale: (hudScale) => set({ hudScale }),

      setQuality: (quality) => set({ quality, autoTier: 2 }),

      dropTier: () => set((state) => ({ autoTier: Math.max(0, state.autoTier - 1) })),

      markHintsSeen: () => set({ hintsSeen: true }),

      skip: () =>
        set((state) => ({
          hp: healedBy(state.hp, state.levels, SKIP_HEAL),
          ...afterPick(state.queue, state.levels, state.classId),
        })),

      saveCheckpoint: () =>
        set((state) => {
          if (state.status !== 'playing' && state.status !== 'choosing') {
            return {}
          }
          return { checkpoint: takeCheckpoint(state) }
        }),

      resume: () => {
        const cp = useGame.getState().checkpoint
        if (!cp) {
          return
        }
        setHero(cp.classId)
        set({ ...freshRun(cp.seed, cp.classId), ...cp, classId: cp.classId })
      },

      togglePause: () =>
        set((state) => {
          if (state.status === 'playing') {
            return { status: 'paused' }
          }
          if (state.status === 'paused') {
            return { status: 'playing' }
          }
          return {}
        }),

      hurt: (amount) =>
        set((state) => {
          if (state.status !== 'playing') {
            return {}
          }

          const absorbed = Math.min(state.shield, amount)
          const shield = state.shield - absorbed
          const hp = Math.max(0, state.hp - (amount - absorbed))
          if (hp > 0) {
            return { hp, shield }
          }

          return recordDeath(state, hp)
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
          if (xp < needed) {
            return { xp }
          }
          return {
            xp: xp - needed,
            level: state.level + 1,
            ...show(state, { title: 'Level Up!', kind: 'levelUp' }),
          }
        }),

      openChest: () => set((state) => show(state, { title: 'Treasure!', kind: 'chest' })),

      openCrate: () => set((state) => show(state, { title: 'Crate!', kind: 'crate' })),

      choose: (picked) =>
        set((state) => {
          const card =
            picked.kind === 'random' ? rollCards(state.levels, 1, state.classId)[0] : picked
          if (!card) {
            return afterPick(state.queue, state.levels, state.classId)
          }
          if (card.kind === 'heal') {
            return {
              hp: healedBy(state.hp, state.levels, CRATE.healAmount),
              ...afterPick(state.queue, state.levels, state.classId),
            }
          }
          const levels = { ...state.levels, [card.id]: card.level }
          const bonusHp = maxHpOf(levels) - maxHpOf(state.levels)
          const shield = state.shield + maxShieldOf(levels) - maxShieldOf(state.levels)
          return {
            levels,
            hp: state.hp + bonusHp,
            shield,
            ...afterPick(state.queue, levels, state.classId),
          }
        }),
    }),
    {
      name: 'threelearn',
      storage: createJSONStorage(throttledStorage),
      partialize: (state) => ({
        board: state.board,
        classId: state.classId,
        muted: state.muted,
        volume: state.volume,
        musicVolume: state.musicVolume,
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
