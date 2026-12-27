import soljson from 'virtual:soljson'
import type { SolcOutput } from '@tevm/solc'
import { z } from 'zod'

export type MessageResult = {
	success: boolean
	result: {
		data?: SolcOutput
		id: string
	}
	error?: string
}

const compile = soljson.cwrap('solidity_compile', 'string', ['string', 'number', 'number'], null)
const reset = soljson.cwrap('solidity_reset', null, [], null)

const params = z.object({
	code: z.string(),
	id: z.string(),
})
onmessage = (e) => {
	const { code, id } = params.parse(e.data)
	try {
		const input = JSON.stringify({
			language: 'Solidity',
			settings: { outputSelection: { '*': { '*': ['*'] } } },
			sources: { 'contract.sol': { content: code } },
		})
		// No import callback. The editor compiles a single self-contained source.
		const data: SolcOutput = JSON.parse(compile(input, 0, 0))
		postMessage({ success: true, result: { id, data } })
	} catch (error) {
		postMessage({
			success: false,
			result: { id },
			error: error instanceof Error ? error.message : error,
		})
	} finally {
		reset()
	}
}
