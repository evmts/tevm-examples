'use client'

import { useShallow } from 'zustand/react/shallow'
import type { FC } from 'react'
import { useMedia } from 'react-use'
import { toast } from 'sonner'
import { extractChain } from 'viem'

import { CHAINS } from '@/lib/constants/providers'
import { useConfigStore } from '@/lib/store/use-config'
import { useProviderStore } from '@/lib/store/use-provider'
import { useTxStore } from '@/lib/store/use-tx'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import ElapsedTime from '@/components/common/elapsed-time'
import TooltipResponsive from '@/components/common/tooltip-responsive'
import ComboBoxResponsive from '@/components/templates/combobox-responsive'

type ChainSelectionProps = {
	hydrating?: boolean
}

/**
 * @notice Select a chain from the list of supported chains
 * @dev This will create or retrieve a Tevm client in local storage
 * @dev The state of various chains can be saved/retrieved from local storage, each
 * on their own key
 * @param hydrating Whether the app is still hydrating or not
 */
const ChainSelection: FC<ChainSelectionProps> = ({ hydrating = false }) => {
	/* ---------------------------------- STATE --------------------------------- */
	// Expand from tablet breakpoint
	const isTablet = useMedia('(min-width: 640px)', false) // sm
	// Get the account and loading (fetching) status of the account & abi (+ method to fetch & update)
	const { account, fetchingAccount } = useConfigStore(
		useShallow((state) => ({
			account: state.account,
			fetchingAccount: state.fetchingAccount,
		})),
	)

	const { chain, client, forkTime, initializing, setProvider } = useProviderStore(
		useShallow((state) => ({
			// Get the current chain (selected from the combobox)
			chain: state.chain,
			// Get the current Tevm client
			client: state.client,
			// The fork time for the current chain
			forkTime: state.forkTime,
			// The initialization status of the current chain & client
			initializing: state.initializing,
			// Set the current provider from the combobox (chain + Tevm client)
			setProvider: state.setProvider,
		})),
	)

	const forkedAt = forkTime[chain.id]
	const processing = useTxStore((state) => Boolean(state.processing))
	// Reset the transaction history for a chain
	const resetTxs = useTxStore((state) => state.resetTxs)

	/* -------------------------------- HANDLERS -------------------------------- */
	const resetCurrentClient = async () => {
		if (!client || initializing || fetchingAccount || processing) return
		const loading = toast.loading('Forking chain...', {
			description: `Creating a fresh fork of ${chain.name} at the latest block...`,
		})
		const next = await setProvider(chain, account?.address, 'fresh')
		if (!next) {
			toast.error('Could not fork chain', {
				id: loading,
				description: `Check the RPC connection for ${chain.name}. Your current fork and history are unchanged.`,
			})
			return
		}
		resetTxs(chain.id)
		toast.success('Chain reset', {
			id: loading,
			description: `Forked ${chain.name} at the latest block and cleared local transaction history.`,
		})
	}

	/* --------------------------------- RENDER --------------------------------- */
	return (
		<div className="relative grid grid-cols-[minmax(0,1fr)_min-content] justify-between gap-1 sm:flex sm:items-start">
			{initializing || hydrating ? (
				<Skeleton className="h-[36px] min-w-0 w-full sm:w-[250px]" />
			) : (
				<ComboBoxResponsive
					items={CHAINS.map((chain) => ({
						value: chain.id.toString(),
						label: chain.name,
					}))}
					label="Chain"
					disabled={fetchingAccount}
					selected={{
						value: chain.id.toString(),
						label: chain.name,
					}}
					setSelected={async (chainOption) => {
						const selectedChain = extractChain({
							chains: CHAINS,
							id: Number(chainOption.value),
						})
						// Change the chain (and update the account)
						const client = await setProvider(selectedChain, account?.address)
						// Catch any issue if the client could not be set
						if (!client) {
							toast.error('Failed to set provider', {
								description: `The provider for ${selectedChain.name} could not be retrieved`,
							})
						}
					}}
					header="Select a chain"
					className="min-w-0 w-full sm:w-[250px]"
				/>
			)}
			{isTablet ? <div className="grow" /> : null}
			<div className="flex items-center gap-2">
				{initializing || hydrating ? (
					<Skeleton className="h-[32px] w-[85px]" />
				) : (
					<Button
						variant="outline"
						size="sm"
						onClick={resetCurrentClient}
						disabled={!client || fetchingAccount || processing}
					>
						Fork chain
					</Button>
				)}
				<TooltipResponsive
					trigger="info"
					content="Replace the local state and transaction history of this chain with a fresh fork at the latest block."
				/>
			</div>
			<div className="right-0 -bottom-5 col-span-2 justify-self-end text-xs font-semibold text-gray-500 sm:absolute">
				{!initializing && forkedAt ? (
					<TooltipResponsive
						trigger={
							<span>
								<ElapsedTime start={forkedAt} prefix="Forked" suffix="ago" />
							</span>
						}
						content={new Date(forkedAt).toLocaleString()}
					/>
				) : (
					<Skeleton className="h-4 w-full" />
				)}
			</div>
		</div>
	)
}

export default ChainSelection
