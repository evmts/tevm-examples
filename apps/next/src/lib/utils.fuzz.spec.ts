import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { formatInputValue } from './utils';

// Deterministic by default; override with FUZZ_SEED / FUZZ_RUNS to explore.
const params = {
  seed: Number(process.env.FUZZ_SEED ?? 20261124),
  numRuns: Number(process.env.FUZZ_RUNS ?? 500),
};

const uint256 = fc.bigInt({ min: BigInt(0), max: (BigInt(1) << BigInt(256)) - BigInt(1) });
const separator = fc.constantFrom(',', ' ', ', ', ' ,', '  ', ',  ');

describe(`${formatInputValue.name} (fuzz)`, () => {
  it('round-trips any uint256 written in decimal', async () => {
    await fc.assert(
      fc.property(uint256, (value) => {
        expect(formatInputValue('uint256', value.toString())).toBe(value);
      }),
      params,
    );
  });

  it('parses uint arrays joined by any mix of commas and spaces', async () => {
    await fc.assert(
      fc.property(fc.array(uint256, { minLength: 1, maxLength: 8 }), separator, (values, sep) => {
        expect(formatInputValue('uint256[]', values.join(sep))).toEqual(values);
      }),
      params,
    );
  });

  it('accepts every even-length hex string as bytes and returns it unchanged', async () => {
    await fc.assert(
      fc.property(fc.uint8Array({ maxLength: 64 }), (bytes) => {
        const hex = `0x${Buffer.from(bytes).toString('hex')}`;
        expect(formatInputValue('bytes', hex)).toBe(hex);
      }),
      params,
    );
  });

  it('rejects any boolean spelling other than true/false/1/0', async () => {
    await fc.assert(
      fc.property(
        fc.string().filter((s) => !['true', 'false', '1', '0'].includes(s)),
        (value) => {
          expect(() => formatInputValue('bool', value)).toThrow('Invalid boolean');
        },
      ),
      params,
    );
  });
});

describe('generated pasted inputs', () => {
	it('recovers arbitrary mixtures of boolean words and toggle values', () => {
		fc.assert(fc.property(fc.array(fc.tuple(fc.boolean(), fc.boolean())), (pairs) => {
			const input = pairs.map(([value, numeric]) => numeric ? Number(value) : value).join(',\n')
			expect(formatInputValue('bool[]', input)).toEqual(pairs.map(([value]) => value))
		}), params)
	})

	it('interprets any hex quantity without losing significant bits', () => {
		fc.assert(fc.property(uint256, (amount) => {
			expect(formatInputValue('uint256', `0x${amount.toString(16)}`)).toBe(amount)
		}), params)
	})

	it('preserves ordering and byte widths across pasted byte arrays', () => {
		fc.assert(fc.property(fc.array(fc.uint8Array({ maxLength: 32 })), (arrays) => {
			const encoded = arrays.map((bytes) => `0x${Buffer.from(bytes).toString('hex')}`)
			expect(formatInputValue('bytes[]', encoded.join('\t, '))).toEqual(encoded)
		}), params)
	})

	it('leaves arbitrary scalar text untouched even when it contains array delimiters', () => {
		fc.assert(fc.property(fc.string(), fc.string(), (left, right) => {
			const input = `${left}, \n${right}`
			expect(formatInputValue('string', input)).toBe(input)
		}), params)
	})
})
