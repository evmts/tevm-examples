# @tevm/example-esbuild

Example project demonstrating [Tevm](https://tevm.sh/) Solidity imports with [esbuild](https://esbuild.github.io/) (`@tevm/esbuild-plugin`) and [viem](https://viem.sh/).

## Getting started

```sh
pnpm install
cp example.env .env   # set RPC_URL_MAINNET for live fork calls
pnpm dev
```

`build.js` bundles `src/index.ts` with `@tevm/esbuild-plugin` so `.sol` imports resolve into typed `@tevm/contract` instances. `@tevm/ts-plugin` is configured in `tsconfig.json` for TypeScript editor support.

## Testing

```sh
pnpm typecheck
pnpm build
pnpm test       # unit tests
pnpm test:e2e   # runs dist/index.js against a local JSON-RPC stub
```

See [examples.tevm.sh/guides/esbuild](https://examples.tevm.sh/guides/esbuild) for the full walkthrough.

## See also

- [Bun example](../bun)
- [Next.js example](../next)
- [SvelteKit + Ethers example](../svelte-ethers)
- [Vite + React example](../vite)
- [Tevm core repository](https://github.com/evmts/tevm)
