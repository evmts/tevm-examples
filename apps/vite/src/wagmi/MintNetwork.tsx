import type { ReactNode } from 'react'
import { type Address, useAccount, useNetwork } from 'wagmi'
import { addresses } from '../addresses'

export const deployment = { chainId: 420, address: addresses[420] } as const

// Only mount the hooks that contact the deployment once the wallet matches it.
export function MintNetwork({ children }: { children: (account: Address) => ReactNode }) {
	const { address, isConnected } = useAccount()
	const { chain } = useNetwork()
	if (!isConnected || !address) return <p role="status">Connect your wallet to continue.</p>
	if (chain?.id !== deployment.chainId || chain.unsupported) {
		return <p role="status">Switch your wallet to the configured network (chain {deployment.chainId}).</p>
	}
	return <div key={address}>{children(address)}</div>
}
