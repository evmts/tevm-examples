import { describe, expect, it } from 'vitest'
import { stringify } from './stringify'

describe(stringify.name, () => {
	it('stringifies a value', () => {
		expect(stringify({ a: 1, b: BigInt(420) })).toBe('{"a":1,"b":"420"}')
	})
})

describe(stringify.name, () => {
	it('converts bigint values before calling a custom replacer', () => {
		expect(
			stringify({ amount: BigInt(420) }, (key, value) =>
				key === 'amount' && typeof value === 'string' ? `${value} wei` : value,
			),
		).toBe('{"amount":"420 wei"}')
	})

	it('keeps every digit of a nested negative bigint when indenting', () => {
		const value = { transfer: { delta: BigInt('-9007199254740993') } }
		expect(stringify(value, null, 2)).toBe('{\n  "transfer": {\n    "delta": "-9007199254740993"\n  }\n}')
	})

	it('honors an array replacer like JSON.stringify', () => {
		const value = { a: 1, b: 2 }
		const replacer = ['a']

		expect(stringify(value, replacer)).toBe(JSON.stringify(value, replacer))
		expect(stringify(value, replacer)).toBe('{"a":1}')
	})

	it('preserves list order, array entries and decimal bigints without reading excluded keys', () => {
		const value = Object.freeze({
			amount: 9007199254740993n,
			logs: [{ amount: 1n, hidden: true }, 2n],
			get omitted() {
				throw new Error('should not be read')
			},
		})
		expect(stringify(value, ['logs', 'amount', 'logs'])).toBe(
			'{"logs":[{"amount":"1"},"2"],"amount":"9007199254740993"}',
		)
	})

	it('preserves toJSON and only rejects cycles reached through the list', () => {
		const value = { date: new Date(0), self: {} }
		value.self = value
		expect(stringify(value, ['date'])).toBe(JSON.stringify(value, ['date']))
		expect(() => stringify(value, ['self'])).toThrow(TypeError)
	})
})
