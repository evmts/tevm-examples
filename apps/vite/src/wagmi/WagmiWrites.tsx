import { type Address, useContractRead, useContractWrite, useWaitForTransaction } from 'wagmi'
import { WagmiMintExample } from '../contracts/WagmiMintExample.sol'
import { getRandomInt } from '../utils/getRandomInt'
import { deployment, MintNetwork } from './MintNetwork'

export const WagmiWrites = () => <MintNetwork>{(account) => <Mint account={account} />}</MintNetwork>

function Mint({ account }: { account: Address }) {
	const balance = useContractRead({
		...WagmiMintExample.read.balanceOf(account),
		...deployment,
	})

	const mint = useContractWrite({
		// Calling the helper includes both mint overloads in the ABI.
		...WagmiMintExample.write.mint(),
		...deployment,
		account,
	})

	const confirmation = useWaitForTransaction({
		chainId: deployment.chainId,
		hash: mint.data?.hash,
		enabled: Boolean(mint.data?.hash),
		onSuccess: () => void balance.refetch(),
	})

	const confirming = Boolean(mint.data?.hash) && !confirmation.data && !confirmation.error
	const pending = mint.isLoading || confirming
	const error = mint.error ?? confirmation.error

	return (
		<div>
			{balance.error ? (
				<p role="alert">Could not read balance. {balance.error.message}</p>
			) : (
				<p>Balance: {balance.data?.toString() ?? 'Loading…'}</p>
			)}
			<button type="button" disabled={pending} onClick={() => mint.write({ args: [BigInt(getRandomInt())] })}>
				Mint
			</button>
			{pending && <p role="status">{mint.isLoading ? 'Confirm in your wallet…' : 'Waiting for confirmation…'}</p>}
			{error && <p role="alert">Mint failed. {error.message}</p>}
			{confirmation.data?.status === 'reverted' && <p role="alert">Mint reverted.</p>}
			{confirmation.data?.status === 'success' && <p role="status">Mint confirmed.</p>}
		</div>
	)
}
