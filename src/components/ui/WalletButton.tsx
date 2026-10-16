import { useAccount, useConnect, useDisconnect, useSwitchChain } from 'wagmi'
import { CHAIN } from '../../web3/config'
import { shortAddress } from '../../web3/address'
import { MenuButton } from './MenuButton'

export function WalletButton() {
  const { address, chainId, isConnected } = useAccount()
  const { connect, connectors, isPending } = useConnect()
  const { disconnect } = useDisconnect()
  const { switchChain } = useSwitchChain()

  if (!isConnected || !address) {
    return (
      <MenuButton
        label={isPending ? 'Connecting…' : 'Connect wallet'}
        onClick={() => connect({ connector: connectors[0], chainId: CHAIN.id })}
      />
    )
  }

  if (chainId !== CHAIN.id) {
    return (
      <MenuButton
        label={`Switch to ${CHAIN.name}`}
        onClick={() => switchChain({ chainId: CHAIN.id })}
      />
    )
  }

  return <MenuButton label={`${shortAddress(address)} · Disconnect`} onClick={() => disconnect()} />
}
