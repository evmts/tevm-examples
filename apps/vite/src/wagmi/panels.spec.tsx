import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addresses } from '../addresses'
import { WagmiEvents } from './WagmiEvents'
import { WagmiReads } from './WagmiReads'
import { WagmiWrites } from './WagmiWrites'

const hooks = vi.hoisted(() => ({
	useAccount: vi.fn(),
	useNetwork: vi.fn(),
	useContractRead: vi.fn(),
	useContractWrite: vi.fn(),
	useWaitForTransaction: vi.fn(),
	useContractEvent: vi.fn(),
}))
vi.mock('wagmi', () => hooks)
vi.mock('../contracts/WagmiMintExample.sol', () => ({
	WagmiMintExample: {
		read: { balanceOf: (account: string) => ({ args: [account] }) },
		write: { mint: () => ({ functionName: 'mint' }) },
		events: { Transfer: { eventName: 'Transfer' } },
	},
}))

const account = '0x0000000000000000000000000000000000000001'
beforeEach(() => {
	vi.resetAllMocks()
	hooks.useAccount.mockReturnValue({ address: account, isConnected: true })
	hooks.useNetwork.mockReturnValue({ chain: { id: 420 } })
	hooks.useContractRead.mockReturnValue({ data: 0n })
	hooks.useContractWrite.mockReturnValue({})
	hooks.useWaitForTransaction.mockReturnValue({})
})

describe('wallet network', () => {
	it.each([WagmiReads, WagmiWrites, WagmiEvents])('keeps %s inactive until connected on chain 420', (Panel) => {
		hooks.useAccount.mockReturnValueOnce({ isConnected: false })
		expect(renderToStaticMarkup(<Panel />)).toContain('Connect your wallet')
		hooks.useNetwork.mockReturnValue({ chain: { id: 1 } })
		expect(renderToStaticMarkup(<Panel />)).toContain('Switch your wallet')
		expect(hooks.useContractRead).not.toHaveBeenCalled()
		expect(hooks.useContractWrite).not.toHaveBeenCalled()
		expect(hooks.useWaitForTransaction).not.toHaveBeenCalled()
		expect(hooks.useContractEvent).not.toHaveBeenCalled()
	})

	it('pins mint, balance, and receipt to the same deployment and waits for a hash', () => {
		const deployment = { address: addresses[420], chainId: 420 }
		expect(renderToStaticMarkup(<WagmiWrites />)).toContain('Balance: 0')
		expect(hooks.useContractRead).toHaveBeenCalledWith({ ...deployment, args: [account] })
		expect(hooks.useContractWrite).toHaveBeenCalledWith({ ...deployment, account, functionName: 'mint' })
		expect(hooks.useWaitForTransaction).toHaveBeenCalledWith(expect.objectContaining({ chainId: 420, enabled: false }))
	})

	it('disables mint while signing or waiting and displays a rejected request', () => {
		hooks.useContractWrite.mockReturnValueOnce({ isLoading: true })
		expect(renderToStaticMarkup(<WagmiWrites />)).toContain('disabled')
		hooks.useContractWrite.mockReturnValueOnce({ data: { hash: '0x1234' } })
		const waiting = renderToStaticMarkup(<WagmiWrites />)
		expect(waiting).toContain('disabled')
		expect(waiting).toContain('Waiting for confirmation')
		hooks.useContractWrite.mockReturnValueOnce({ error: new Error('Rejected') })
		const rejected = renderToStaticMarkup(<WagmiWrites />)
		expect(rejected).toContain('Rejected')
		expect(rejected).not.toContain('disabled')
	})
})

describe('transfer events', () => {
	it('shows the empty state before any logs arrive', () => {
		expect(renderToStaticMarkup(<WagmiEvents />)).toContain('Waiting for transfer events')
	})

	it('preserves each bigint log across consecutive deliveries before a rerender', () => {
		hooks.useContractEvent.mockImplementationOnce(({ listener }) => {
			listener([{ tokenId: 9007199254740993n }, { tokenId: 9007199254740994n }])
			listener([{ tokenId: 9007199254740995n }])
		})
		const markup = renderToStaticMarkup(<WagmiEvents />)
		expect(markup).toContain('9007199254740993')
		expect(markup).toContain('9007199254740994')
		expect(markup).toContain('9007199254740995')
	})
})
