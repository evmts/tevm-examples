import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import type { Chain } from '@/lib/types/providers'

const test = vi.hoisted(() => ({
	create: vi.fn(),
	refresh: vi.fn(async () => undefined),
	chain: { id: 1, name: 'Ethereum', custom: { rpcUrl: 'https://offline.invalid' } },
}))

vi.mock('tevm', () => ({ createMemoryClient: test.create }))
vi.mock('tevm/utils', () => ({ getAddress: vi.fn() }))
vi.mock('tevm/sync-storage-persister', () => ({ createSyncStoragePersister: (options: unknown) => options }))
vi.mock('@/lib/constants/defaults', () => ({ DEFAULT_CHAIN: test.chain }))
vi.mock('@/lib/constants/providers', () => ({
	CHAINS: [test.chain],
	ALCHEMY_API_KEY: '',
	STANDALONE_RPC_CHAINS: [1],
}))
vi.mock('@/lib/store/use-config', () => ({ useConfigStore: { getState: () => ({ updateAccount: test.refresh }) } }))
vi.mock('@/lib/local-storage', () => ({ TEVM_PREFIX: 'test_' }))
vi.mock('@/lib/utils', () => ({ getFunctionId: vi.fn() }))

const chain = test.chain as Chain
const address = '0x0000000000000000000000000000000000000001'
const key = 'TEVM_CLIENT_1'
const saved = new Map<string, string>()
const storage: Pick<Storage, 'getItem' | 'removeItem' | 'setItem'> = {
	getItem: (name: string) => saved.get(name) ?? null,
	removeItem: (name: string) => saved.delete(name),
	setItem: (name: string, value: string) => saved.set(name, value),
}

function client(chainId = 1) {
	return {
		getChainId: vi.fn(async () => chainId),
		tevmReady: vi.fn(async () => undefined as void),
		reset: vi.fn(),
	}
}

beforeEach(() => {
	vi.resetModules()
	vi.clearAllMocks()
	test.create.mockReset()
	vi.stubGlobal('localStorage', storage)
	vi.stubGlobal('window', { localStorage: storage, location: { pathname: '/' } })
	saved.clear()
	saved.set(key, 'prior state')
	saved.set('TEVM_CLIENT_10', 'other chain')
	saved.set('test_provider', JSON.stringify({ state: { chainId: 1, forkTime: { 1: 123 } }, version: 0 }))
})

afterEach(() => {
	vi.restoreAllMocks()
	vi.unstubAllGlobals()
})

async function restored() {
	const original = client()
	test.create.mockReturnValueOnce(original)
	const { useProviderStore: store } = await import('./use-provider')
	await vi.waitFor(() => expect(store.getState().client).toBe(original))
	expect(store.getState().forkTime[1]).toBe(123)
	expect(test.create.mock.calls[0][0].persister.storage.getItem(key)).toBe('prior state')
	return { original, store }
}

it('waits for a fresh fork before replacing the client and retires delayed writes from the old one', async () => {
	const { original, store } = await restored()
	const next = client()
	const gate = Promise.withResolvers<void>()
	next.tevmReady.mockReturnValueOnce(gate.promise)
	test.create.mockReturnValueOnce(next)
	const { setProvider } = store.getState()
	const task = setProvider(chain, address, 'fresh')
	await vi.waitFor(() => expect(next.tevmReady).toHaveBeenCalledOnce())
	const { fork, persister } = test.create.mock.calls[1][0]
	expect(fork.blockTag).toBe('latest')
	expect(persister.storage.getItem(key)).toBeNull()
	expect(saved.get(key)).toBe('prior state')
	expect(store.getState().client).toBe(original)
	expect(store.getState().forkTime[1]).toBe(123)
	expect(await setProvider(chain, undefined, 'fresh')).toBeNull()
	gate.resolve()
	expect(await task).toBe(next)
	expect(await setProvider(chain, undefined)).toBe(next)
	expect(test.create).toHaveBeenCalledTimes(2)
	expect(original.reset).not.toHaveBeenCalled()
	expect(test.refresh).toHaveBeenCalledWith(address, { updateAbi: true, chain, client: next })
	expect(saved.has(key)).toBe(false)
	const time = store.getState().forkTime[1]
	expect(time).toBeGreaterThan(123)
	expect(JSON.parse(saved.get('test_provider')!).state.forkTime[1]).toBe(time)
	persister.storage.setItem(key, 'new state')
	test.create.mock.calls[0][0].persister.storage.setItem(key, 'stale write')
	expect(saved.get(key)).toBe('new state')
	expect(saved.get('TEVM_CLIENT_10')).toBe('other chain')
})

it.each(['offline', 'wrong chain', 'storage full'])('preserves the fork on %s', async (mode) => {
	const { original, store } = await restored()
	const candidate = client(mode === 'wrong chain' ? 10 : 1)
	if (mode === 'storage full') {
		const write = storage.setItem
		vi.spyOn(storage, 'setItem').mockImplementation((name, value) => {
			if (name === key && value === 'pending') throw new Error('storage full')
			write(name, value)
		})
	}
	test.create.mockImplementationOnce(({ persister }) => {
		persister.storage.setItem(key, 'pending')
		if (mode === 'offline') candidate.tevmReady.mockRejectedValueOnce(new Error('offline'))
		return candidate
	})
	expect(await store.getState().setProvider(chain, address, 'fresh')).toBeNull()
	expect(store.getState().client).toBe(original)
	expect(store.getState().initializing).toBe(false)
	expect(test.refresh).not.toHaveBeenCalled()
	expect(JSON.parse(saved.get('test_provider')!).state.forkTime[1]).toBe(123)
	expect(saved.get(key)).toBe('prior state')
	test.create.mock.calls[0][0].persister.storage.setItem(key, 'still active')
	expect(saved.get(key)).toBe('still active')
})

it('clears only the selected history and preserves previous snapshots', async () => {
	const { useTxStore } = await import('./use-tx')
	const prior = { 1: [], 10: [] }
	useTxStore.setState({ txHistory: prior })
	useTxStore.getState().resetTxs(1)
	expect(prior).toEqual({ 1: [], 10: [] })
	expect(useTxStore.getState().txHistory).toEqual({ 10: [] })
	expect(JSON.parse(saved.get('test_txs')!).state.txHistory).toEqual({ 10: [] })
})
