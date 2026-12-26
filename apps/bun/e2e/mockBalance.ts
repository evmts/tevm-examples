import { mock } from 'bun:test'

mock.module('tevm/memory-client', () => ({
	createMemoryClient: () => ({ readContract: async () => BigInt('9007199254740993') }),
}))
