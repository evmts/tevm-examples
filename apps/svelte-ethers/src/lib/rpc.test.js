import { FetchRequest } from 'ethers'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resolveRpcUrl, withProvider } from './rpc.js'

describe('resolveRpcUrl', () => {
	it.each([undefined, '', '   '])('uses the public endpoint for %j', (value) => {
		expect(resolveRpcUrl(value)).toBe('https://ethereum-rpc.publicnode.com')
	})

	it('keeps a configured endpoint', () => {
		expect(resolveRpcUrl(' http://127.0.0.1:8545 ')).toBe('http://127.0.0.1:8545')
	})
})

describe('withProvider', () => {
	let requests = 0

	beforeEach(() => {
		requests = 0
		vi.useFakeTimers()
		vi.spyOn(console, 'log').mockImplementation(() => {})
		FetchRequest.registerGetUrl(async () => {
			requests++
			throw new Error('offline')
		})
	})

	afterEach(() => {
		vi.useRealTimers()
		vi.restoreAllMocks()
	})

	it('stops network activity after a failed read', async () => {
		const attempt = withProvider('http://rpc.invalid', (provider) => provider.send('eth_blockNumber', []))
		const rejected = expect(attempt.result).rejects.toThrow()
		await vi.advanceTimersByTimeAsync(100)
		await rejected
		const settledRequests = requests
		expect(settledRequests).toBeGreaterThan(0)

		await vi.advanceTimersByTimeAsync(5_000)
		expect(requests).toBe(settledRequests)
	})

	it('stops background probing when destroyed mid-read', async () => {
		const attempt = withProvider('http://rpc.invalid', async (provider) => {
			await provider.send('eth_blockNumber', []).catch(() => {})
			return new Promise(() => {})
		})
		await vi.advanceTimersByTimeAsync(1_500)
		const requestsBeforeDestroy = requests
		expect(requestsBeforeDestroy).toBeGreaterThan(1)

		attempt.destroy()
		await vi.advanceTimersByTimeAsync(5_000)
		expect(requests).toBe(requestsBeforeDestroy)
	})
})
