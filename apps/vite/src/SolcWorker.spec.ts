import { expect, it, vi } from 'vitest'

it('compiles successive drafts offline with the bundled compiler', async () => {
	const post = vi.fn()
	vi.stubGlobal('postMessage', post)
	vi.stubGlobal('onmessage', null)
	vi.stubGlobal('window', globalThis)
	try {
		await import('./SolcWorker')
		for (const id of ['Draft', 'Edited']) {
			window.onmessage!(
				new MessageEvent('message', { data: { id, code: `pragma solidity ^0.8.0; contract ${id} {}` } }),
			)
			const reply = post.mock.lastCall?.[0]
			expect(reply.success).toBe(true)
			expect(reply.result.id).toBe(id)
			expect(Object.keys(reply.result.data.contracts['contract.sol'])).toEqual([id])
		}
	} finally {
		vi.unstubAllGlobals()
	}
})
