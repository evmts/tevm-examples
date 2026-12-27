import { useQuery } from '@tanstack/react-query'
import { Contract } from '@tevm/ethers'
import { JsonRpcProvider } from 'ethers'
import { addresses } from './addresses'
import { WagmiMintExample } from './contracts/WagmiMintExample.sol'

const getBalance = async (url: string) => {
	const provider = new JsonRpcProvider(url, 420)
	try {
		const contract = new Contract(addresses[420], WagmiMintExample.abi, provider)
		return await contract.balanceOf(addresses[420])
	} finally {
		provider.destroy()
	}
}

export const EthersExample = () => {
	const url = import.meta.env.VITE_RPC_URL_420?.trim()
	const { error, isLoading, data } = useQuery(['ethers.Contract().balanceOf', url], () => getBalance(url), {
		enabled: Boolean(url),
		retry: false,
	})

	if (!url) return <div role="status">Set VITE_RPC_URL_420 to read a balance on chain 420.</div>
	if (isLoading) return <div role="status">Loading balance…</div>
	if (error) return <div role="alert">Could not load balance. Check VITE_RPC_URL_420.</div>
	return <div>{data?.toString()}</div>
}
