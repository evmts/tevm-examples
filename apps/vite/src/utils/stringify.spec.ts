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
})
