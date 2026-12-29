import { describe, expect, it } from 'vitest'
import { formatCurrency } from './format-currency'

describe('currency display', () => {
	it.each([
		['ETH', '0', 18, '0', '0'],
		['ETH', '9999999999999', 18, '<0.00001', '0.000009999999999999'],
		['ETH', '10000000000000', 18, '0.00001', '0.00001'],
		['ETH', '10000000000001', 18, '0.00001', '0.000010000000000001'],
		['MATIC', '99999999999', 18, '<0.0000001', '0.000000099999999999'],
		['MATIC', '100000000000', 18, '0.0000001', '0.0000001'],
		['MATIC', '1234567890123', 18, '0.0000012', '0.000001234567890123'],
		['ETH', '1200000', 6, '1.2', '1.2'],
		['ETH', '1', 6, '<0.00001', '0.000001'],
		['ETH', '10', 6, '0.00001', '0.00001'],
		['TOKEN', '1', 6, '<0.0001', '0.000001'],
		['TOKEN', '-1', 6, '>-0.0001', '-0.000001'],
		['TOKEN', '100', 6, '0.0001', '0.0001'],
		['TOKEN', '9007199254740993', 0, '9007199254740993', '9007199254740993'],
		['TOKEN', '900719925474099312345', 5, '9007199254740993.1235', '9007199254740993.12345'],
	] as const)('formats %s amount %s with %i decimals', (symbol, amount, decimals, displayed, exact) => {
		expect(formatCurrency(amount, symbol, decimals)).toEqual({ exact, displayed })
		expect(formatCurrency(BigInt(amount), symbol, decimals)).toEqual({ exact, displayed })
	})

	it('keeps USD in major units and preserves cents beyond the safe integer range', () => {
		expect(formatCurrency(12.5, 'USD', 18).displayed).toBe('$12.50')
		expect(formatCurrency('9007199254740993.01', 'USD', 18).displayed).toBe('$9,007,199,254,740,993.01')
	})
})
