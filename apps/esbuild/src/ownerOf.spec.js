import { describe, expect, it } from 'bun:test'
import { createMemoryClient, PREFUNDED_ACCOUNTS } from 'tevm'
import { encodeFunctionData, getAddress, parseEther } from 'viem'
import { mainnet } from 'viem/chains'
import { DeployableExampleContract } from '../e2e/DeployableExampleContract.s.sol'
import { addresses } from './addresses.js'
import { rpcUrls } from './constants.js'
import { ownerOf } from './ownerOf.js'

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
			...DeployableExampleContract.deploy(),
			from: PREFUNDED_ACCOUNTS[0].address,
			addToBlockchain: true,
		})
		expect(deployment.errors).toBeUndefined()
		const address = deployment.createdAddress
		for (const [tokenId, owner] of tokens) {
			await client.tevmSetAccount({ address: owner, balance: parseEther('1') })
			const mint = await client.tevmCall({
				to: address,
				from: owner,
				data: encodeFunctionData(DeployableExampleContract.write.mint(tokenId)),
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

describe('ownerOf client boundary', () => {
	it('defaults to token one on the configured mainnet deployment', async () => {
		const client = { readContract: async (request) => request }
		expect(await ownerOf(undefined, { client })).toMatchObject({
			functionName: 'ownerOf',
			address: addresses[1],
			args: [BigInt(1)],
		})
	})

	it('treats token zero as an explicit ID', async () => {
		const client = { readContract: async ({ args }) => args[0] }
		expect(await ownerOf(BigInt(0), { client })).toBe(BigInt(0))
	})

	it('does not mutate options when reusing a deployment override', async () => {
		const client = { readContract: async ({ address }) => address }
		const options = Object.freeze({ client, address: addresses[10] })
		expect(await ownerOf(BigInt(2), options)).toBe(addresses[10])
		expect(await ownerOf(BigInt(2), { client })).toBe(addresses[1])
	})

	it('propagates a failed owner lookup without retrying another token', async () => {
		let reads = 0
		const failure = new Error('token not minted')
		const client = {
			readContract: async () => {
				reads++
				throw failure
			},
		}
		await expect(ownerOf(BigInt(7), { client })).rejects.toBe(failure)
		expect(reads).toBe(1)
	})

	it('does not cache an owner across transfers', async () => {
		let owner = PREFUNDED_ACCOUNTS[0].address
		const client = { readContract: async () => owner }
		expect(await ownerOf(BigInt(7), { client })).toBe(owner)
		owner = PREFUNDED_ACCOUNTS[1].address
		expect(await ownerOf(BigInt(7), { client })).toBe(owner)
	})

	it('encodes full-width token IDs at every byte boundary using the generated Solidity ABI', async () => {
		const client = { readContract: async (request) => encodeFunctionData(request) }
		for (let width = 1; width <= 32; width++) {
			const word = 'ff'.repeat(width).padStart(64, '0')
			expect(await ownerOf(BigInt(`0x${word}`), { client })).toBe(`0x6352211e${word}`)
		}
	})

	it('keeps concurrent generated deployment and token combinations paired', async () => {
		const client = { readContract: async ({ address, args }) => [address, args[0]] }
		const pairs = Array.from({ length: 20 }, (_, i) => [
			`0x${(i + 10).toString(16).padStart(40, '0')}`,
			BigInt(100 - i),
		])
		expect(await Promise.all(pairs.map(([address, id]) => ownerOf(id, { address, client })))).toEqual(pairs)
	})
})
