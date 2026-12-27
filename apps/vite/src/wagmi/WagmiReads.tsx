import { type Address, useContractRead } from 'wagmi'
import { WagmiMintExample } from '../contracts/WagmiMintExample.sol'
import { deployment, MintNetwork } from './MintNetwork'

export const WagmiReads = () => <MintNetwork>{(account) => <Reads address={account} />}</MintNetwork>

function Reads({ address }: { address: Address }) {
	const { data: balance } = useContractRead({
		/**
		 * Spreading in a method will spread abi, address and args
		 * Hover over balanceOf and click go-to-definition should take you to the method definition in solidity if compiling from solidity
		 */
		...WagmiMintExample.read.balanceOf(address),
		...deployment,
	})
	const { data: totalSupply } = useContractRead({
		...WagmiMintExample.read.totalSupply(),
		...deployment,
	})
	const { data: tokenUri } = useContractRead({
		...WagmiMintExample.read.tokenURI(BigInt(1)),
		...deployment,
	})
	const { data: symbol } = useContractRead({
		...WagmiMintExample.read.symbol(),
		...deployment,
	})
	const { data: ownerOf } = useContractRead({
		...WagmiMintExample.read.ownerOf(BigInt(1)),
		...deployment,
	})
	return (
		<div>
			<div>
				<div>
					balanceOf({address}): {balance?.toString()}
				</div>
				<div>totalSupply(): {totalSupply?.toString()}</div>
				<div>tokenUri(BigInt(1)): {tokenUri?.toString()}</div>
				<div>symbol(): {symbol?.toString()}</div>
				<div>ownerOf(BigInt(1)): {ownerOf?.toString()}</div>
			</div>
		</div>
	)
}
