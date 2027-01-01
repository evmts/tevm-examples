# @tevm/example-svelte-ethers

SvelteKit example demonstrating [Tevm](https://tevm.sh/) Solidity imports with [`@tevm/ethers`](https://ethers.tevm.sh) and `@tevm/vite-plugin`.

## Getting started

```sh
pnpm install
pnpm dev
```

Set `VITE_RPC_URL` to use your own Ethereum mainnet RPC. If it is unset or blank, the app uses a public endpoint. The value is included in the client bundle.

## Building and testing

```sh
pnpm typecheck
pnpm build
pnpm test
pnpm test:e2e   # starts vite preview and verifies `/` and referenced assets return 200
```

See [examples.tevm.sh/guides/svelte-ethers](https://examples.tevm.sh/guides/svelte-ethers) and [examples.tevm.sh/reference/testing](https://examples.tevm.sh/reference/testing) for details.
