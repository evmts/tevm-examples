import { describe, expect, it } from 'vitest';

import { formatInputValue } from './utils';

describe(formatInputValue.name, () => {
  it('formats Solidity scalar values', () => {
    expect(formatInputValue('uint256', '42')).toBe(BigInt(42));
    expect(formatInputValue('bool', 'true')).toBe(true);
    expect(formatInputValue('bytes32', '0x1234')).toBe('0x1234');
    expect(
      formatInputValue('address', '0x0000000000000000000000000000000000000000'),
    ).toBe('0x0000000000000000000000000000000000000000');
  });

  it('formats comma-separated Solidity arrays', () => {
    expect(formatInputValue('uint256[]', '1,2,3')).toEqual([
      BigInt(1),
      BigInt(2),
      BigInt(3),
    ]);
  });

  it('rejects invalid booleans and bytes', () => {
    expect(() => formatInputValue('bool', 'yes')).toThrow('Invalid boolean');
    expect(() => formatInputValue('bytes', 'not-hex')).toThrow('Invalid bytes');
  });
});

describe(`${formatInputValue.name} array separators`, () => {
  it('ignores leading, trailing, and repeated comma or whitespace separators', () => {
    expect(formatInputValue('uint256[]', ' , 1,,, 2  ')).toEqual([
      BigInt(1),
      BigInt(2),
    ]);
  });

  it('treats a comma followed by a space as one separator', () => {
    expect(formatInputValue('uint256[]', '1, 2')).toEqual([BigInt(1), BigInt(2)]);
  });

  it('returns an empty array for delimiter-only input', () => {
    expect(formatInputValue('uint256[]', ',')).toEqual([]);
    expect(formatInputValue('uint256[]', ' , ,,\n\t')).toEqual([]);
  });
});

describe(`${formatInputValue.name} array precision`, () => {
  it('keeps adjacent uint256 values above Number.MAX_SAFE_INTEGER distinct', () => {
    // Expected values are built from strings so the test itself cannot round them.
    expect(
      formatInputValue('uint256[]', '9007199254740992,9007199254740993'),
    ).toEqual([BigInt('9007199254740992'), BigInt('9007199254740993')]);
    expect(
      formatInputValue('uint256[]', '9007199254740993,9007199254740994'),
    ).toEqual([BigInt('9007199254740993'), BigInt('9007199254740994')]);
  });
});
