# @tevm/example-next

## Unreleased

- Fork the selected chain at the latest block. Failed connections leave the current fork, timestamp and transaction history in place.
- Tap a balance to see its exact value on touch tablets. Desktop users can still hover over the balance or focus it with Tab.
- Keep small nonzero balances visible and preserve large values. Keyboard users can inspect exact amounts on narrow screens.
- Filter the chain selector by name or ID. The mobile drawer now respects the same disabled state as the desktop picker.

## 0.0.2

### Patch Changes

- [#1](https://github.com/evmts/tevm-examples/pull/1) [`1d95fff`](https://github.com/evmts/tevm-examples/commit/1d95fff6a75d15318b4db2af1373617609771bfb) Thanks [@roninjin10](https://github.com/roninjin10)! - Parse array inputs such as `1, 2` as `[1n, 2n]`. Splitting on single commas or spaces produced empty items that `BigInt('')` read as `0n`.

- [`66d9138`](https://github.com/evmts/tevm-examples/commit/66d9138f2dbfe3db42a6f6737e360e2c07b8867c) Thanks [@roninjin10](https://github.com/roninjin10)! - Extract the Tevm examples into a standalone integration workspace that consumes published packages.
