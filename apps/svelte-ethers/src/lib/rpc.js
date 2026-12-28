import { JsonRpcProvider } from 'ethers'

const DEFAULT_RPC_URL = 'https://ethereum-rpc.publicnode.com'

/**
 * Blank values count as unset, so `VITE_RPC_URL=` still uses the public endpoint.
 *
 * @param {string | undefined} value
 */
export const resolveRpcUrl = (value) => value?.trim() || DEFAULT_RPC_URL

/**
 * Runs one read with its own mainnet provider and destroys the provider once the read settles.
 * Until it is destroyed, an ethers provider that cannot reach its RPC keeps probing `eth_chainId`.
 *
 * @template T
 * @param {string} rpcUrl
 * @param {(provider: JsonRpcProvider) => Promise<T>} read
 */
export function withProvider(rpcUrl, read) {
	const provider = new JsonRpcProvider(rpcUrl, 1)
	const destroy = () => {
		if (!provider.destroyed) provider.destroy()
	}
	return { result: read(provider).finally(destroy), destroy }
}
