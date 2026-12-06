# @tevm/example-bun

Example project demonstrating [Tevm](https://tevm.sh/) Solidity imports and a forked memory client with [Bun](https://bun.sh) and `@tevm/bun-plugin`.

## Getting started

```sh
pnpm install
pnpm dev
```

## Testing

```sh
pnpm typecheck
pnpm test       # unit tests
pnpm test:e2e   # bun test compiling ExampleContract.sol via @tevm/bun-plugin
```

To run the fork RPC tests, set `RPC_URL` in your environment. See [examples.tevm.sh/guides/bun](https://examples.tevm.sh/guides/bun) for the full walkthrough.

## See also

- [esbuild example](../esbuild)
- [Next.js example](../next)
- [SvelteKit + Ethers example](../svelte-ethers)
- [Vite + React example](../vite)
- [Tevm core repository](https://github.com/evmts/tevm)

## Testing

`pnpm test` runs the ABI and balance-read tests under Bun. `pnpm test:e2e` runs `bun test ./e2e/mint.e2e.ts`, which compiles `ExampleContract.sol` with the Bun plugin, deploys it to an in-memory EVM, and mints a token. It needs Bun but no RPC endpoint. See [Testing](https://examples.tevm.sh/reference/testing) for details.
