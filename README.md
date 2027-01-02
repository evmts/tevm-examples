# Tevm examples

Standalone example applications for [Tevm](https://tevm.sh).

This repository was extracted from
[`evmts/tevm`](https://github.com/evmts/tevm) with its Git history intact. The applications install
Tevm packages from npm instead of using monorepo workspace links, so the workspace also acts as an integration smoke
test for the packages that Tevm users receive.

Documentation for this repository is published at [examples.tevm.sh](https://examples.tevm.sh). Umbrella Tevm
documentation remains at [tevm.sh](https://tevm.sh).

## Requirements

- Node.js 26 (the exact tested version is in `.nvmrc`)
- pnpm 12
- Bun 1.4 for Solidity-import integration tests and interactive Bun runs
- Foundry only for the optional `apps/vite` `build:contracts` and deploy scripts

## Install

```sh
npm install --global pnpm@12.30.1
pnpm install
```

The apps live in [`apps/`](./apps/):

- `bun` — Bun and the Tevm Bun plugin
- `esbuild` — esbuild and the Tevm esbuild plugin
- `next` — Next.js with an in-browser Tevm memory client
- `svelte-ethers` — SvelteKit with the Tevm Ethers adapter
- `vite` — Vite, React, Wagmi, Ethers, and Solidity imports

## Documentation site

The site published at [examples.tevm.sh](https://examples.tevm.sh) lives in [`docs/`](./docs) and is built with
[Vocs](https://vocs.dev) 2.7.2.

```sh
pnpm docs:dev
pnpm docs:build
pnpm docs:preview
```

## Validate the workspace

```sh
pnpm lint
pnpm verify:examples  # validate every app manifest, published-package policy, README commands, and configs
pnpm typecheck
pnpm build
pnpm test             # root verifier and HTTP smoke harness tests, then app tests
pnpm test:fuzz        # 600-trial manifest/config/README fuzzer + next/vite fast-check suites
pnpm test:e2e         # end-to-end smoke test of every built example (run after build)
pnpm bench            # cold/warm manifest validation and Next/Vite helper benchmarks
```

See [`AGENTS.md`](./AGENTS.md) for maintainer invariants, published-package rules, and `jj` workflow conventions.

Every example has an offline `test:e2e` script:

| Example | What the e2e test proves |
| --- | --- |
| `bun` | `bun test` compiles `ExampleContract.sol` through the Bun plugin, deploys it to a memory EVM, and mints a token |
| `esbuild` | `dist/index.js` reads `ownerOf(1)` through a local JSON-RPC stub with the ABI the esbuild plugin compiled |
| `next`, `svelte-ethers`, `vite` | The production server serves `/` with the expected markup and every referenced script and stylesheet |

Fuzz tests use fast-check with a fixed seed. Set `FUZZ_SEED` and `FUZZ_RUNS` to explore further.

RPC-backed tests run only when their documented environment variable is present. Use `RPC_URL` for the Bun example
and `RPC_URL_MAINNET` for the esbuild example.

## Verification evidence

| Gate | Reproduce | Cloudflare result |
| --- | --- | --- |
| Manifest and smoke models | `cd verify/lean && lake build && node differential.mjs` | 4 named theorems in 2 proof modules. The executable manifest oracle agreed with JavaScript on 160 vectors. |
| Source-pinned SMT | `python3 verify/smt/run_smt_suite.py && python3 verify/smt/test_pins.py` | 4 Z3 obligations admitted witnesses and excluded counterexamples. The checker validated 8 source spans and rejected a changed HTTP status predicate. |
| Manifest and config fuzzing | `node scripts/fuzz.mjs --trials 12000` | 12,000 seeded trials exercised caret ranges, conflicting declarations, missing scripts, README commands and JSONC parsing. |
| Safety audit | `python3 scripts/check-safety-audit.py` | 145 source entries matched [SAFETY.md](./SAFETY.md) with zero drift. A changed source file failed the check. |
| Manifest benchmarks | `node scripts/bench-validation.mjs` | 101 fresh processes each measured first-call and warmed validation of a 10-manifest corpus. Every diagnostic matched. |

In a Node 26.5.0 Cloudflare run, first-call median/p95/p99/IQR times were
1,157.961/1,517.400/1,750.060/249.431 µs per corpus. Warmed times were
85.027/110.492/130.999/15.837 µs. The benchmark prints new measurements on every run.

## Published-package policy

Cross-repository Tevm dependencies use caret ranges resolved from npm. The `tevm` meta-package is declared as a
runtime peer at `^1.0.0-next.149` where an example imports the node directly, and is installed as a development
dependency for local validation. No app depends on another workspace package.

## Releases

All five `@tevm/example-*` apps, the root workspace and the docs workspace are private. Run the examples from this
repository. They consume packages from npm, and CI checks the apps and builds the documentation on every push to `main`.
The example apps have no npm release workflow.

`apps/mud` was removed in November 2026: MUD is no longer maintained and `@tevm/mud` was archived without an npm
release. Its last version remains in the Git history.

## License

[MIT](./LICENSE)

## Tested behavior

The mutation runner accepts `--seed 0` and prints `seed=0x0`. It rejects `--seed 4294967296` instead of wrapping it to zero. The manifest and config workflow uses the low 32 bits of the GitHub run ID. To replay a CI failure, pass the printed hexadecimal seed to `node scripts/fuzz.mjs --trials 12000 --seed <seed>`.

The [command tests](scripts/verify-examples.test.mjs) check filtered pnpm commands in example READMEs. The [HTTP tests](scripts/smoke-http.test.mjs) run the smoke harness against a local page and asset.

The [example validator tests](scripts/validation.test.mjs) check how the workspace reads JSON with comments. A line comment can end at a carriage return or at the end of the file. The [property tests](scripts/validation.property.test.mjs) check that adding comments between nested objects cannot hide a missing comma.

The validator remembers the first valid range for each package across all apps. A later conflict points to that first declaration, even when another package appears between them. Fixing an earlier malformed range can therefore change which declaration a conflict cites. The property tests check this behavior across 65,536 combinations.

Run from the repository root.

```sh
node --test --test-concurrency=1 scripts/validation.property.test.mjs scripts/validation.test.mjs scripts/workspace.test.mjs scripts/verify-examples.test.mjs scripts/smoke-http.test.mjs
```

If you change a linked test, update this guide in the same change. [How Smithers checks changes](https://github.com/smithersai/action/blob/201f5da6e2334d60b13ad220f33c391a5403cbab/docs/impact.md)
