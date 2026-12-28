import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { stringify } from './stringify'

// Deterministic by default; override with FUZZ_SEED / FUZZ_RUNS to explore.
const params = {
	seed: Number(process.env.FUZZ_SEED ?? 20261124),
	numRuns: Number(process.env.FUZZ_RUNS ?? 500),
}

// Replace every bigint with its decimal string, which is what stringify promises.
const expected = (value: unknown): unknown => {
	if (typeof value === 'bigint') return value.toString()
	if (Array.isArray(value)) return value.map(expected)
	if (value && typeof value === 'object') {
		return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, expected(inner)]))
	}
	return value
}

const jsonWithBigints = fc.letrec((tie) => ({
	value: fc.oneof(
		{ depthSize: 'small' },
		fc.bigInt(),
		fc.integer(),
		fc.string(),
		fc.boolean(),
		fc.constant(null),
		fc.array(tie('value'), { maxLength: 4 }),
		fc.dictionary(fc.string(), tie('value'), { maxKeys: 4 }),
	),
})).value

describe(`${stringify.name} (fuzz)`, () => {
	it('never throws on bigints and encodes them as decimal strings', async () => {
		await fc.assert(
			fc.property(jsonWithBigints, (value) => {
				expect(JSON.parse(stringify(value))).toEqual(expected(value))
			}),
			params,
		)
	})

	it('matches JSON.stringify for bigint-free values, including indentation', async () => {
		await fc.assert(
			fc.property(fc.jsonValue(), fc.integer({ min: 0, max: 4 }), (value, space) => {
				expect(stringify(value, null, space)).toBe(JSON.stringify(value, null, space))
			}),
			params,
		)
	})
})

describe('formatting generated transaction views', () => {
	it('keeps exact signed deltas recoverable after pretty printing', () => {
		fc.assert(
			fc.property(fc.array(fc.bigInt()), fc.constantFrom('\t', ' ', '    '), (amounts, space) => {
				const text = stringify(amounts, null, space)
				expect(text).toBe(JSON.stringify(amounts.map(String), null, space))
				expect(JSON.parse(text).map(BigInt)).toEqual(amounts)
			}),
			params,
		)
	})

	it('passes converted values to the formatter in log order', () => {
		fc.assert(
			fc.property(fc.array(fc.bigInt()), (amounts) => {
				const seen: string[] = []
				stringify(
					amounts.map((amount) => ({ amount })),
					(key, value) => {
						if (key === 'amount') seen.push(value)
						return value
					},
				)
				expect(seen).toEqual(amounts.map(String))
			}),
			params,
		)
	})

	it('allows filtering generated logs by token amount without losing positional indices', () => {
		fc.assert(
			fc.property(fc.array(fc.bigInt()), fc.bigInt(), (amounts, threshold) => {
				const text = stringify(amounts, (key, value) => (key && BigInt(value) < threshold ? undefined : value))
				expect(JSON.parse(text)).toEqual(amounts.map((amount) => (amount < threshold ? null : String(amount))))
			}),
			params,
		)
	})

	it('matches native property lists after decimal conversion', () => {
		const key = fc.constantFrom('first', 'last', 1, '1', '', 'nested')
		fc.assert(
			fc.property(jsonWithBigints, fc.array(key), (value, keys) => {
				const input = { first: value, last: 42n, 1: [value], '': -1n, nested: { first: value } }
				expect(stringify(input, keys, 2)).toBe(JSON.stringify(expected(input), keys, 2))
			}),
			params,
		)
	})
})
