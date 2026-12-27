import { afterEach, describe, expect, it, vi } from 'vitest'
import { getRandomInt } from './getRandomInt'
import { stringify } from './stringify'

describe('selecting a token ID', () => {
	afterEach(() => {
		vi.restoreAllMocks()
	})

	it('does not choose token zero with the default bounds', () => {
		vi.spyOn(Math, 'random').mockReturnValue(0)
		expect(getRandomInt()).toBe(1)
	})

	it('includes the last available ID with the default upper bound', () => {
		vi.spyOn(Math, 'random').mockReturnValue(1 - Number.EPSILON)
		expect(getRandomInt()).toBe(1_000_000_000)
	})

	it('honors an explicit zero lower bound', () => {
		vi.spyOn(Math, 'random').mockReturnValue(0)
		expect(getRandomInt(0, 5)).toBe(0)
	})

	it('selects a one-token collection without shifting the ID', () => {
		vi.spyOn(Math, 'random').mockReturnValue(0.75)
		expect(getRandomInt(42, 42)).toBe(42)
	})
})

describe('displaying transaction results', () => {
	it('renders a root-level bigint as a quoted decimal', () => {
		expect(stringify(9007199254740993n)).toBe('"9007199254740993"')
	})

	it('preserves the sign on a negative balance delta', () => {
		expect(stringify({ delta: -1000000000000000000n })).toBe('{"delta":"-1000000000000000000"}')
	})

	it('retains ordinary numeric fields beside converted gas amounts', () => {
		expect(JSON.parse(stringify({ index: 0, gas: 0n, success: false }))).toEqual({ index: 0, gas: '0', success: false })
	})

	it('lets a custom formatter replace the entire result at the root', () => {
		expect(stringify(7n, (key, value) => (key === '' ? { wei: value } : value))).toBe('{"wei":"7"}')
	})

	it('supports filtering private UI state from a nested object', () => {
		const data = { result: { amount: 1n, draft: 2n } }
		expect(stringify(data, (key, value) => (key === 'draft' ? undefined : value))).toBe('{"result":{"amount":"1"}}')
	})

	it('retains array positions when a formatter drops a log', () => {
		expect(stringify([1n, 2n], (key, value) => (key === '0' ? undefined : value))).toBe('[null,"2"]')
	})

	it('applies conversion to bigint fields returned by a custom toJSON', () => {
		expect(stringify({ toJSON: () => ({ nonce: 8n }) })).toBe('{"nonce":"8"}')
	})

	it('does not alter cached read-only receipt data', () => {
		const data = Object.freeze({ logs: Object.freeze([1n, 2n]) })
		expect(stringify(data)).toBe('{"logs":["1","2"]}')
		expect(data.logs[0]).toBe(1n)
	})

	it('allows repeated references to a noncyclic result', () => {
		const event = { id: 3n }
		expect(stringify([event, event])).toBe('[{"id":"3"},{"id":"3"}]')
	})

	it('reports cycles instead of silently omitting receipt fields', () => {
		const data: Record<string, unknown> = { nonce: 1n }
		data.self = data
		expect(() => stringify(data)).toThrow(TypeError)
	})

	it('passes callback failures to the caller', () => {
		expect(() =>
			stringify({ amount: 1n }, (key, value) => {
				if (key === 'amount') throw new Error('unknown denomination')
				return value
			}),
		).toThrow('unknown denomination')
	})

	it('does not let a custom formatter change later renders', () => {
		const data = { gas: 120n }
		expect(stringify(data, (key, value) => (key === 'gas' ? `${value} units` : value))).toContain('120 units')
		expect(stringify(data)).toBe('{"gas":"120"}')
	})
})
