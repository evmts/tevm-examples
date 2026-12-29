import { toast } from 'sonner'
import type { MemoryClient } from 'tevm'
import { type Address, getAddress } from 'tevm/utils'
import { extractChain, http } from 'viem'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import type { Chain } from '@/lib/types/providers'
import { DEFAULT_CHAIN } from '@/lib/constants/defaults'
import { ALCHEMY_API_KEY, CHAINS, STANDALONE_RPC_CHAINS } from '@/lib/constants/providers'
import { TEVM_PREFIX } from '@/lib/local-storage'
import { prepareForkStorage } from './fork-storage'
import { useConfigStore } from '@/lib/store/use-config'

/* ---------------------------------- TYPES --------------------------------- */
type ProviderInitialState = {
	chain: Chain
	chainId: Chain['id'] // synced with local storage
	client: MemoryClient | null
	forkTime: Partial<Record<Chain['id'], number>> // synced with local storage
	initializedClients: Partial<Record<number, MemoryClient>>
	initializing: boolean

	isHydrated: boolean
}

type ProviderSetState = {
	setProvider: (chain: Chain, address: Address | undefined, mode?: 'reuse' | 'fresh') => Promise<MemoryClient | null>

	hydrate: () => void
}

type ProviderStore = ProviderInitialState & ProviderSetState

/* ---------------------------------- STORE --------------------------------- */
/**
 * @notice A store to manage the current chain selection and the associated Tevm client
 */
export const useProviderStore = create<ProviderStore>()(
	persist(
		(set, get) => ({
			// The current chain the contract is on
			chain: DEFAULT_CHAIN,
			chainId: DEFAULT_CHAIN.id,
			// The current Tevm client
			client: null,
			// The timestamp of the fork for each chain (when first initialized or when reset)
			forkTime: {},
			// The hydration status to prevent displaying default values on first mount
			// when the local storage is not yet rehydrated
			isHydrated: false,

			// Clients that were already initialized
			initializedClients: {},
			// Whether a client is being initialized
			initializing: false,

			// Set the selected chain and its client on user selection (or on first mount)
			// Fetch the state of the account if there is one
			setProvider: async (chain, address, mode = 'reuse') => {
				const { initializing, initializedClients, forkTime } = get()
				if (initializing) return null
				set({ initializing: true })

				const fresh = mode === 'fresh'
				let client = fresh ? undefined : initializedClients[chain.id]
				try {
					if (!client) {
						// The pinned anvil_reset restores the original block. A new
						// client without restored EVM state reads the latest block.
						const { createMemoryClient } = await import('tevm')
						const { createSyncStoragePersister } = await import('tevm/sync-storage-persister')
						const cache = prepareForkStorage(localStorage, chain.id, fresh)
						const url = chain.custom.rpcUrl
						const rpc = STANDALONE_RPC_CHAINS.includes(chain.id) ? url : `${url}${ALCHEMY_API_KEY}`
						const next = createMemoryClient({
							persister: createSyncStoragePersister({ storage: cache.storage, key: cache.key }),
							fork: {
								blockTag: 'latest',
								transport: http(rpc)({}),
							},
						})

						await next.tevmReady()
						if ((await next.getChainId()) !== chain.id) throw new Error('Unexpected fork chain')
						cache.activate(() => get().initializedClients[chain.id] === next)
						client = next
					}
				} catch {
					set({ initializing: false })
					return null
				}

				set({
					chain,
					chainId: chain.id,
					client,
					initializedClients: { ...initializedClients, [chain.id]: client },
					forkTime: fresh || !forkTime[chain.id] ? { ...forkTime, [chain.id]: Date.now() } : forkTime,
					initializing: false,
				})

				if (address) {
					const config = useConfigStore.getState()
					void config.updateAccount(address, { updateAbi: true, chain, client }).catch(() => {
						config.setFetchingAccount(false)
						toast.error('Could not refresh the account. Try searching for the address again.')
					})
				}
				return client
			},

			hydrate: () => set({ isHydrated: true }),
		}),
		{
			name: `${TEVM_PREFIX}provider`,
			storage: createJSONStorage(() => window.localStorage),
			// We only need to store the chain id and the fork time
			partialize: (state: ProviderStore) => ({
				chainId: state.chain.id,
				forkTime: state.forkTime,
			}),
			onRehydrateStorage: () => async (state, error) => {
				if (error) console.error('Failed to rehydrate provider store:', error)
				if (!state) return

				// Retrieve the full chain object from the id
				const { chainId, setProvider, hydrate } = state
				const chain = extractChain({ chains: CHAINS, id: chainId })

				// In case the user is directly landing on an address page (or refreshing)
				const addressInSearch = window.location.pathname.split('/').pop()
				const address = addressInSearch ? getAddress(addressInSearch) : undefined

				setProvider(chain, address)
				hydrate()
			},
		},
	),
)
