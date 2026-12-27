import { Contract } from '@tevm/ethers'
import { getAddress, Interface } from 'ethers'
import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import { addresses } from './addresses'
import { EthersMintExample } from './contracts/EthersMintExample.sol'
import Page from './routes/+page.svelte'

const abi = new Interface(JSON.stringify(EthersMintExample.abi))
const owner = getAddress(addresses[10])

describe('contract reader page before hydration', () => {
	it('labels the displayed token with its mainnet deployment', () => {
		const { body } = render(Page)
		expect(body).toContain('Token #1')
		expect(body).toContain(addresses[1])
		expect(body).not.toContain(addresses[10])
	})

	it('disables refresh while the initial reads are pending', () => {
		const { body } = render(Page)
		expect(body).toMatch(/<button[^>]*disabled[^>]*>[\s\S]*?Refresh/)
		expect(body).toMatch(/role="status"[^>]*>[\s\S]*?Reading contract/)
		expect(body).not.toContain('Retry')
	})

	it('renders placeholders for all three values without fabricated zero balances', () => {
		const { body } = render(Page)
		expect(body.match(/—/g)).toHaveLength(3)
		expect(body).toContain('ownerOf(1)')
		expect(body).toContain('balanceOf(owner)')
	})
})

describe('Solidity import consumed by ethers', () => {
	it('exposes each page read as a view returning the expected scalar', () => {
		for (const [name, type] of [
			['totalSupply', 'uint256'],
			['ownerOf', 'address'],
			['balanceOf', 'uint256'],
		]) {
			const method = abi.getFunction(name)
			expect(method?.stateMutability).toBe('view')
			expect(method?.outputs.map((output) => output.type)).toEqual([type])
		}
	})

	it('keeps both mint overloads distinguishable when encoding token zero', () => {
		const automatic = abi.encodeFunctionData('mint()', [])
		const explicit = abi.encodeFunctionData('mint(uint256)', [0n])
		expect(explicit.slice(0, 10)).not.toBe(automatic)
		expect(abi.parseTransaction({ data: explicit })?.args[0]).toBe(0n)
	})

	it('preserves every byte width of token IDs in the page owner query', () => {
		for (let bytes = 1; bytes <= 32; bytes++) {
			const word = 'ab'.repeat(bytes).padStart(64, '0')
			expect(abi.encodeFunctionData('ownerOf', [BigInt(`0x${word}`)])).toBe(`0x6352211e${word}`)
		}
	})

	it('composes all three page reads through the adapter with a local call runner', async () => {
		const calls: string[] = []
		const supply = 9007199254740993n
		const runner = {
			provider: null,
			async call(request: { data?: string | null; to?: unknown }) {
				expect(request.to).toBe(addresses[1])
				const parsed = abi.parseTransaction({ data: request.data ?? '0x' })
				if (!parsed) throw new Error('Unknown page read')
				calls.push(parsed.name)
				if (parsed.name === 'ownerOf') expect(parsed.args[0]).toBe(1n)
				if (parsed.name === 'balanceOf') expect(parsed.args[0]).toBe(owner)
				const result = parsed.name === 'ownerOf' ? owner : parsed.name === 'totalSupply' ? supply : 0n
				return abi.encodeFunctionResult(parsed.fragment, [result])
			},
		}
		const contract = new Contract(addresses[1], EthersMintExample.abi, runner)
		expect(await contract.totalSupply()).toBe(supply)
		expect(await contract.balanceOf(await contract.ownerOf(1n))).toBe(0n)
		expect(calls).toEqual(['totalSupply', 'ownerOf', 'balanceOf'])
	})
})
