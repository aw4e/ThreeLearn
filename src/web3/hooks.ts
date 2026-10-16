import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import type { BaseError } from 'viem'
import { useAccount, useReadContract, useWaitForTransactionReceipt, useWriteContract } from 'wagmi'
import type { OnchainEntry, SubmitScoreState } from '../types'
import { leaderboardAbi } from './abi/leaderboard'
import { LEADERBOARD_ADDRESS } from './address'
import { CHAIN } from './config'

const BOARD_SIZE = 10n

export const isOnchainReady = Boolean(LEADERBOARD_ADDRESS)

const contract = {
  address: LEADERBOARD_ADDRESS,
  abi: leaderboardAbi,
  chainId: CHAIN.id,
} as const

export function useOnchainBoard() {
  const query = useReadContract({
    ...contract,
    functionName: 'topPlayers',
    args: [BOARD_SIZE],
    query: { enabled: isOnchainReady },
  })
  const [addresses, scores] = query.data ?? [[], []]
  const entries: OnchainEntry[] = addresses.map((address, i) => ({ address, score: scores[i] }))
  return { entries, isLoading: query.isLoading, isError: query.isError }
}

export function useMyBest() {
  const { address } = useAccount()
  const query = useReadContract({
    ...contract,
    functionName: 'bestScore',
    args: address ? [address] : undefined,
    query: { enabled: isOnchainReady && Boolean(address) },
  })
  return query.data ?? 0
}

export function useSubmitScore(): SubmitScoreState {
  const queryClient = useQueryClient()
  const { writeContract, data: hash, isPending, error, reset } = useWriteContract()
  const receipt = useWaitForTransactionReceipt({ hash, chainId: CHAIN.id })

  useEffect(() => {
    if (receipt.isSuccess) {
      queryClient.invalidateQueries()
    }
  }, [receipt.isSuccess, queryClient])

  const failure = error ?? receipt.error
  let status: SubmitScoreState['status'] = 'idle'
  if (failure) {
    status = 'failed'
  } else if (receipt.isSuccess) {
    status = 'done'
  } else if (hash) {
    status = 'confirming'
  } else if (isPending) {
    status = 'signing'
  }

  return {
    status,
    hash,
    message: failure ? ((failure as BaseError).shortMessage ?? failure.message) : undefined,
    submit: (score: number) => {
      if (LEADERBOARD_ADDRESS) {
        writeContract({
          ...contract,
          address: LEADERBOARD_ADDRESS,
          functionName: 'submitScore',
          args: [score],
        })
      }
    },
    reset,
  }
}
