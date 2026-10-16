import type { Score } from '../types'

const KILL_POINTS = 2
const LEVEL_POINTS = 50

export const runScore = ({ time, kills, level }: Pick<Score, 'time' | 'kills' | 'level'>) =>
  Math.floor(time) + kills * KILL_POINTS + level * LEVEL_POINTS
