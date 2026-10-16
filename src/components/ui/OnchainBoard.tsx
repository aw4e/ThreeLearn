import { useAccount } from 'wagmi'
import { shortAddress } from '../../web3/address'
import { isOnchainReady, useOnchainBoard } from '../../web3/hooks'

export function OnchainBoard() {
  const { address } = useAccount()
  const { entries, isLoading, isError } = useOnchainBoard()

  if (!isOnchainReady) {
    return <p className="empty">No contract set. Add VITE_LEADERBOARD_ADDRESS to .env.</p>
  }
  if (isLoading) {
    return <p className="empty">Reading the chain…</p>
  }
  if (isError) {
    return <p className="empty">The chain did not answer. Try again later.</p>
  }
  if (!entries.length) {
    return <p className="empty">No scores on chain yet. Be the first.</p>
  }

  return (
    <ol className="board chain">
      {entries.map((entry, i) => (
        <li key={entry.address} className={entry.address === address ? 'mine' : undefined}>
          <span>#{i + 1}</span>
          <span>{shortAddress(entry.address)}</span>
          <span>{entry.score} pts</span>
        </li>
      ))}
    </ol>
  )
}
