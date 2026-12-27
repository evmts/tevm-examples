import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'
import { EthersExample } from './EthersExample'

const mocks = vi.hoisted(() => ({
	query: vi.fn((_key: unknown[], _read: () => Promise<bigint>) => ({})),
	provider: vi.fn(),
	destroy: vi.fn(),
}))

vi.mock('@tanstack/react-query', () => ({ useQuery: mocks.query }))
vi.mock('./contracts/WagmiMintExample.sol', () => ({ WagmiMintExample: { abi: [] } }))
vi.mock('ethers', () => ({
	JsonRpcProvider: class {
		constructor(url: string, chain: number) {
			mocks.provider(url, chain)
		}
		destroy = mocks.destroy
	},
}))
vi.mock('@tevm/ethers', () => ({
	Contract: class {
		balanceOf = async () => 123n
	},
}))

afterEach(() => {
	vi.unstubAllEnvs()
	vi.clearAllMocks()
})

it('keeps the query off when chain 420 has no endpoint', () => {
	vi.stubEnv('VITE_RPC_URL_420', '')
	expect(renderToStaticMarkup(<EthersExample />)).toContain('Set VITE_RPC_URL_420')
	expect(mocks.query).toHaveBeenCalledWith(
		expect.any(Array),
		expect.any(Function),
		expect.objectContaining({ enabled: false }),
	)
})

it('uses the configured endpoint and releases the provider after reading', async () => {
	vi.stubEnv('VITE_RPC_URL_420', 'https://rpc.invalid')
	renderToStaticMarkup(<EthersExample />)
	const [, read] = mocks.query.mock.calls[0]
	await expect(read()).resolves.toBe(123n)
	expect(mocks.provider).toHaveBeenCalledWith('https://rpc.invalid', 420)
	expect(mocks.destroy).toHaveBeenCalledOnce()
})
