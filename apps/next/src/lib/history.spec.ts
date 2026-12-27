import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { formatTx } from './local-storage'
import type { TxResponse } from './types/tx'

let context: Parameters<typeof formatTx>[1]

beforeAll(async () => {
	const { createMemoryClient } = await import('tevm')
	const client = createMemoryClient()
	await client.tevmReady()
	const address = '0x0000000000000000000000000000000000001234'
	await client.tevmSetAccount({ address, balance: BigInt(0), nonce: BigInt(1) })
	const target = await client.tevmGetAccount({ address })
	context = {
		chainId: 1,
		caller: '0x0000000000000000000000000000000000000001',
		target,
		functionName: 'balanceOf',
		inputValues: [],
		value: '0',
	}
})

function entry(data: unknown, messages?: string[]) {
	const tx = {
		result: { rawData: '0x1234', executionGasUsed: BigInt('9007199254740993'), data },
		couldDecodeOutput: data !== undefined,
		errors: messages?.map((message) => ({ title: 'Contract call', message })),
		value: '0',
	} as unknown as TxResponse
	return formatTx(tx, context)
}

describe('preparing history for the browser', () => {
	afterEach(() => { vi.restoreAllMocks() })

	it('falls back to raw bytes when decoding is unavailable', () => {
		expect(entry(undefined)).toMatchObject({ data: '0x1234', decoded: false })
	})

	it('does not discard a decoded false return value', () => {
		expect(entry(false)).toMatchObject({ data: 'false', decoded: true, status: 'success' })
	})

	it('preserves a successful empty string result', () => {
		expect(entry('').data).toBe('')
	})

	it('keeps a zero balance distinct from the raw payload', () => {
		expect(entry(BigInt(0)).data).toBe('0')
	})

	it('converts tuple fields independently in ABI order', () => {
		const tuple = [BigInt('9007199254740993'), false, '0x00', 7]
		expect(entry(tuple).data).toEqual(['9007199254740993', 'false', '0x00', '7'])
		expect(typeof tuple[0]).toBe('bigint')
	})

	it('retains the array shape of an empty decoded list', () => {
		expect(entry([]).data).toEqual([])
	})

	it('stores execution gas as an exact decimal above Number.MAX_SAFE_INTEGER', () => {
		expect(entry(1).gasUsed).toBe('9007199254740993')
	})

	it('uses null for unavailable diagnostics and logs', () => {
		expect(entry(1)).toMatchObject({ errors: null, logs: null, status: 'success' })
	})

	it('distinguishes an empty error list from an unavailable list', () => {
		expect(entry(1, [])).toMatchObject({ errors: [], status: 'success' })
	})

	it('records a plain execution failure with its original diagnostic', () => {
		expect(entry(undefined, ['invalid opcode'])).toMatchObject({
			status: 'failure', errors: [{ title: 'Contract call', message: 'invalid opcode' }],
		})
	})

	it('recognizes a revert after an unrelated diagnostic without dropping either error', () => {
		const tx = entry(undefined, ['call failed', 'execution reverted'])
		expect(tx.status).toBe('revert')
		expect(tx.errors?.map((error) => error.message)).toEqual(['call failed', 'execution reverted'])
	})

	it('marks the save time while leaving id allocation to the history store', () => {
		vi.spyOn(Date, 'now').mockReturnValue(1700000000123)
		const tx = entry(1)
		expect(tx.timestamp).toBe(1700000000123)
		expect(tx).not.toHaveProperty('id')
		expect(tx.context).toEqual(context)
	})
})
