import { describe, expect, it } from 'vitest'
import { cn, formatInputValue, getFunctionId, getFunctionName } from './utils'

const address = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
const func = (fields: object) => ({ type: 'function', ...fields }) as Parameters<typeof getFunctionId>[1]
const event = { type: 'event', name: 'Transfer' } as Parameters<typeof getFunctionName>[0]

describe('contract argument fields', () => {
	it('checksums lowercase address inputs', () => {
		expect(formatInputValue('address', address.toLowerCase())).toBe(address)
	})

	it('rejects a list containing a malformed address', () => {
		expect(() => formatInputValue('address[]', `${address},0x01`)).toThrow()
	})

	it('keeps the order and multiplicity of checksummed addresses', () => {
		expect(formatInputValue('address[]', `${address}, ${address.toLowerCase()}`)).toEqual([address, address])
	})

	it('interprets numeric boolean values from a toggle', () => {
		expect(formatInputValue('bool', 0)).toBe(false)
		expect(formatInputValue('bool', 1)).toBe(true)
	})

	it('allows mixed boolean spellings from a pasted list', () => {
		expect(formatInputValue('bool[]', 'true, 0\n1\tfalse')).toEqual([true, false, true, false])
	})

	it('rejects a bad boolean even after parsing earlier list entries', () => {
		expect(() => formatInputValue('bool[]', 'true,1,no')).toThrow('Invalid boolean')
	})

	it('does not turn separators alone into zero arguments', () => {
		expect(formatInputValue('uint256[]', ', \n,,\t')).toEqual([])
	})

	it('accepts a single numeric value for a dynamic integer list', () => {
		expect(formatInputValue('uint8[]', 42)).toEqual([BigInt(42)])
	})

	it('parses hexadecimal and decimal integers in the same pasted list', () => {
		expect(formatInputValue('uint256[]', '0xff, 255')).toEqual([BigInt(255), BigInt(255)])
	})

	it('reports fractional input before a contract call', () => {
		expect(() => formatInputValue('uint256', '2.5')).toThrow()
	})

	it('retains empty bytes within a bytes array', () => {
		expect(formatInputValue('bytes[]', '0x, 0x00')).toEqual(['0x', '0x00'])
	})

	it('rejects an unprefixed bytes field in a list', () => {
		expect(() => formatInputValue('bytes[]', '0x01, ff')).toThrow('Invalid bytes')
	})

	it('preserves punctuation and whitespace for a scalar string', () => {
		expect(formatInputValue('string', '  hello, world  ')).toBe('  hello, world  ')
	})

	it('keeps opaque array values as strings including leading zeros', () => {
		expect(formatInputValue('string[]', '01,002,3')).toEqual(['01', '002', '3'])
	})
})

describe('contract interface labels and rows', () => {
	it('prefers the declared name over signature metadata', () => {
		expect(getFunctionName(func({ name: 'mint', sig: 'mint(uint256)' }), 3)).toBe('mint')
	})

	it('uses a known signature ahead of a selector', () => {
		expect(getFunctionName(func({ sig: 'mint()', selector: '0x12345678' }), 1)).toBe('mint()')
	})

	it('keeps selector-only entries callable', () => {
		expect(getFunctionName(func({ selector: '0x12345678' }), 2)).toBe('0x12345678')
	})

	it('generates a label from the supplied row index for an unknown function', () => {
		expect(getFunctionName(func({}), 0)).toBe('function-0')
	})

	it('uses the event name unchanged', () => {
		expect(getFunctionName(event, 5)).toBe('Transfer')
	})

	it('assigns distinct input rows to overloads while skipping event entries', () => {
		const a = func({ name: 'mint', sig: 'mint()' })
		const b = func({ name: 'mint', sig: 'mint(uint256)' })
		const abi = [event, a, event, b]
		expect(getFunctionId(abi, a)).toBe('0')
		expect(getFunctionId(abi, b)).toBe('1')
	})

	it('lets the caller override conflicting utility classes without dropping responsive rules', () => {
		expect(cn('p-2 md:p-4', { hidden: false }, 'p-8')).toBe('md:p-4 p-8')
	})
})
