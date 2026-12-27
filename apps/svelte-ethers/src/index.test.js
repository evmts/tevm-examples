import { describe, expect, it } from 'vitest'
import { getAddress } from 'ethers'
import { addresses } from './addresses'

describe('deployment addresses', () => {
	it('contains valid Ethereum addresses for the configured chains', () => {
		// The page constructs its contract with addresses[1].
		expect(addresses).toHaveProperty('1')
		for (const [chainId, address] of Object.entries(addresses)) {
			expect(chainId).toMatch(/^[1-9]\d*$/)
			expect(() => getAddress(address)).not.toThrow()
		}
	})
})
