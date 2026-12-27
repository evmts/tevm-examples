import { getAddress } from 'ethers'
import { describe, expect, it } from 'vitest'
import manifest from '../package.json'
import { addresses } from './addresses'

describe('package manifest', () => {
	it('declares the repository directory of this example', () => {
		expect(manifest.repository.directory).toBe('apps/svelte-ethers')
	})
})

describe('deployment addresses', () => {
	it('contains at least one configured deployment', () => {
		expect(Object.keys(addresses).length).toBeGreaterThan(0)
	})

	it('contains valid Ethereum addresses for the configured chains', () => {
		for (const address of Object.values(addresses)) {
			expect(() => getAddress(address)).not.toThrow()
		}
	})
})
