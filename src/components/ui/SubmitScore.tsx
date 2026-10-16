import { motion } from 'framer-motion'
import { useAccount } from 'wagmi'
import { PRESS } from '../../lib/motion'
import type { SubmitScoreProps } from '../../types'
import { CHAIN } from '../../web3/config'
import { isOnchainReady, useMyBest, useSubmitScore } from '../../web3/hooks'
import { runScore } from '../../web3/score'

const LABELS = {
  idle: 'Submit to Monad',
  signing: 'Confirm in wallet…',
  confirming: 'Confirming…',
  done: 'Submitted',
  failed: 'Try again',
} as const

export function SubmitScore({ score }: SubmitScoreProps) {
  const { isConnected, chainId } = useAccount()
  const best = useMyBest()
  const { status, hash, message, submit, reset } = useSubmitScore()
  const points = runScore(score)

  if (!isOnchainReady || !isConnected || chainId !== CHAIN.id) {
    return null
  }

  const busy = status === 'signing' || status === 'confirming'
  const beaten = points <= best && status !== 'done'

  return (
    <section className="panel submit-score">
      <h3>On-chain</h3>
      <p>
        This run: {points} pts{best > 0 && ` · your best on chain: ${best} pts`}
      </p>
      {beaten ? (
        <p className="empty">Not above your best on chain, nothing to submit.</p>
      ) : (
        <motion.button
          className="primary"
          disabled={busy || status === 'done'}
          onClick={() => {
            reset()
            submit(points)
          }}
          {...PRESS}
        >
          {LABELS[status]}
        </motion.button>
      )}
      {status === 'failed' && <p className="empty">{message}</p>}
      {hash && (
        <a href={`${CHAIN.blockExplorers.default.url}/tx/${hash}`} target="_blank" rel="noreferrer">
          View transaction
        </a>
      )}
    </section>
  )
}
