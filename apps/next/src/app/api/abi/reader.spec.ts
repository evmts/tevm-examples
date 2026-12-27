import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchAbi } from '../../../lib/whatsabi'
import { POST } from './route'

const fixtures = vi.hoisted(() => ({
	autoload: vi.fn(),
	provider: { name: 'offline' },
}))
vi.mock('@/lib/utils', async () => import('../../../lib/utils'))
vi.mock('../../../lib/constants/providers', () => ({
	CHAINS: [
		{
			id: 1,
			custom: { provider: fixtures.provider },
			blockExplorers: { default: { apiUrl: 'https://explorer.invalid/api' } },
		},
	],
}))
vi.mock('@shazow/whatsabi', () => ({
	autoload: fixtures.autoload,
	loaders: {
		SourcifyABILoader: class {
			constructor(public options: object) {}
		},
		EtherscanV1ABILoader: class {
			constructor(public options: object) {}
		},
		MultiABILoader: class {
			constructor(public loaders: object[]) {}
		},
	},
}))

const address = '0xAa00000000000000000000000000000000000042'
const chain = { id: 1 } as Parameters<typeof fetchAbi>[1]

function send(body: string) {
	return POST(new Request('https://example.invalid/api/abi', { method: 'POST', body }))
}

beforeEach(() => {
	fixtures.autoload.mockReset()
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string, init: RequestInit) => {
			expect(url).toBe('/api/abi')
			expect(init.method).toBe('POST')
			expect(new Headers(init.headers).get('Content-Type')).toBe('application/json')
			return send(String(init.body))
		}),
	)
})
afterEach(() => {
	vi.unstubAllGlobals()
	vi.restoreAllMocks()
})

describe('ABI request handling', () => {
	it('returns a JSON error for malformed input before starting a lookup', async () => {
		const response = await send('{')
		expect(response.status).toBe(400)
		expect(await response.json()).toEqual({ error: 'Invalid chain or contract address' })
		expect(fixtures.autoload).not.toHaveBeenCalled()
	})

	it('requires a numeric registry ID even for an otherwise valid query', async () => {
		expect((await send(JSON.stringify({ chainId: '1', contractAddress: address }))).status).toBe(400)
		expect(fixtures.autoload).not.toHaveBeenCalled()
	})

	it('rejects a missing contract address', async () => {
		expect((await send(JSON.stringify({ chainId: 1 }))).status).toBe(400)
		expect(fixtures.autoload).not.toHaveBeenCalled()
	})

	it('rejects every truncated prefix of a complete contract address', async () => {
		for (let length = 0; length < address.length; length++) {
			const response = await send(JSON.stringify({ chainId: 1, contractAddress: address.slice(0, length) }))
			expect(response.status).toBe(400)
		}
		expect(fixtures.autoload).not.toHaveBeenCalled()
	})

	it('reports lookup failures as a gateway error with a stable response body', async () => {
		fixtures.autoload.mockRejectedValueOnce(new Error('provider unavailable'))
		const response = await send(JSON.stringify({ chainId: 1, contractAddress: address }))
		expect(response.status).toBe(502)
		expect(await response.json()).toEqual({ error: 'Failed to fetch abi' })
	})
})

describe('browser ABI reader through the local route', () => {
	it('preserves address case and tries Sourcify before the configured explorer', async () => {
		fixtures.autoload.mockResolvedValueOnce({ abi: [] })
		await fetchAbi(address, chain)
		expect(fixtures.autoload).toHaveBeenCalledWith(address, {
			provider: fixtures.provider,
			abiLoader: expect.objectContaining({
				loaders: [
					expect.objectContaining({ options: { chainId: 1 } }),
					expect.objectContaining({ options: expect.objectContaining({ baseURL: 'https://explorer.invalid/api' }) }),
				],
			}),
		})
	})

	it('distinguishes an empty ABI from a response without ABI data', async () => {
		fixtures.autoload.mockResolvedValueOnce({ abi: [] }).mockResolvedValueOnce({})
		expect(await fetchAbi(address, chain)).toEqual({ success: true, data: [] })
		expect(await fetchAbi(address, chain)).toEqual({ success: true, data: null })
	})

	it('fills unnamed rows using original ABI indices while retaining event metadata', async () => {
		const event = { type: 'event', name: 'Mint', inputs: [{ name: 'id', type: 'uint256' }] }
		fixtures.autoload.mockResolvedValueOnce({ abi: [event, { type: 'function', inputs: [] }] })
		expect(await fetchAbi(address, chain)).toEqual({
			success: true,
			data: [event, { type: 'function', inputs: [], name: 'function-1' }],
		})
	})

	it('recovers from a failed lookup on a later request', async () => {
		const report = vi.spyOn(console, 'error').mockImplementation(() => {})
		fixtures.autoload.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ abi: [] })
		expect(await fetchAbi(address, chain)).toEqual({ success: false, data: null })
		expect(report).toHaveBeenCalledWith('Failed to fetch abi:', expect.objectContaining({ status: 502 }))
		expect(await fetchAbi(address, chain)).toEqual({ success: true, data: [] })
	})

	it('keeps parallel address lookups separate when user selection changes', async () => {
		const other = '0x0000000000000000000000000000000000000011'
		fixtures.autoload.mockImplementation(async (value: string) => ({
			abi: [{ type: 'function', name: value === address ? 'deposit' : 'withdraw' }],
		}))
		const responses = await Promise.all([fetchAbi(address, chain), fetchAbi(other, chain)])
		expect(responses.map((response) => response.data?.[0].name)).toEqual(['deposit', 'withdraw'])
	})
})
