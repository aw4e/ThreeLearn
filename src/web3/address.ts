import type { Address } from 'viem'

export const LEADERBOARD_ADDRESS = import.meta.env.VITE_LEADERBOARD_ADDRESS as Address | undefined

export const shortAddress = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`
