import { describe, expect, it } from 'bun:test'
import { createMemoryClient, PREFUNDED_ACCOUNTS } from 'tevm'
import { DeployableExampleContract } from '../e2e/DeployableExampleContract.s.sol'
import { ownerOf } from './ownerOf.js'
import { encodeFunctionData, getAddress, parseEther } from 'viem'
import { addresses } from './addresses.js'
import { rpcUrls } from './constants.js'
import { mainnet } from 'viem/chains'

describe('ownerOf', () => {
	it('has a valid mainnet deployment and RPC URL', () => {
		expect(getAddress(addresses[mainnet.id])).toBe(addresses[mainnet.id])
		expect(() => new URL(rpcUrls[mainnet.id])).not.toThrow()
	})

	const tokens = [
		[BigInt(1), '0x1a1E021A302C237453D3D45c7B82B19cEEB7E2e6'],
		[BigInt(420), '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC'],
	]

	it('reads each minted owner from the deployed example contract', async () => {
		const client = createMemoryClient()
		const deployment = await client.tevmDeploy({
			...DeployableExampleContract.deploy(), from: PREFUNDED_ACCOUNTS[0].address, addToBlockchain: true,
		})
		expect(deployment.errors).toBeUndefined()
		const address = deployment.createdAddress
		for (const [tokenId, owner] of tokens) {
			await client.tevmSetAccount({ address: owner, balance: parseEther('1') })
			const mint = await client.tevmCall({
				to: address, from: owner, data: encodeFunctionData(DeployableExampleContract.write.mint(tokenId)),
				addToBlockchain: true,
			})
			expect(mint.errors).toBeUndefined()
		}
		for (const [tokenId, owner] of tokens) {
			expect(await ownerOf(tokenId, { client, address })).toBe(owner)
		}
	})

	if (process.env.RPC_URL_MAINNET) {
		it('reads both owners from mainnet', async () => {
			expect(await ownerOf()).toBe(tokens[0][1])
			expect(await ownerOf(BigInt(420))).toBe(tokens[1][1])
		})
	}
})
