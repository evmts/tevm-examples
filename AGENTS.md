# AGENTS.md — `evmts/tevm-examples`

## Repository Role

Standalone example applications and published-package integration smoke tests for [TEVM](https://tevm.sh):

- `apps/bun` (`@tevm/example-bun`) — Bun + `@tevm/bun-plugin` Solidity imports & forked memory client
- `apps/esbuild` (`@tevm/example-esbuild`) — esbuild + `@tevm/esbuild-plugin` + viem
- `apps/next` (`@tevm/example-next`) — Next.js App Router + in-browser TEVM memory client
- `apps/svelte-ethers` (`@tevm/example-svelte-ethers`) — SvelteKit + `@tevm/ethers` + `@tevm/vite-plugin`
- `apps/vite` (`@tevm/example-vite`) — Vite + React + Wagmi + Ethers + Solidity imports
- `docs/` (`@tevm/examples-docs`) — Vocs 2.x docs site published at [examples.tevm.sh](https://examples.tevm.sh)

## Non-Negotiable Invariants

1. **Published-Package Policy (No Workspace Links):** Keep all example apps private and omit `publishConfig`. Example apps must install `@tevm/*` and `tevm` from npm using caret ranges—never `workspace:*` or cross-app workspace dependencies—so this repo remains a faithful consumer smoke test.
2. **Every Example Is Complete & Wired:** Every app under `apps/` must declare `build`, `dev`, `test`, `test:e2e`, and `typecheck` scripts, be wired into root `package.json` scripts, carry a `README.md` whose documented `pnpm` commands and relative links resolve cleanly, and pass `pnpm verify:examples`.
3. **Offline E2E Reproducibility:** Every app's `test:e2e` must pass offline without external RPC credentials (RPC-backed tests gate on `RPC_URL` / `RPC_URL_MAINNET`).
4. **Strict Formatting & Linting:** All workspace files must pass `pnpm lint`. Check formatting separately with `pnpm exec biome format <changed-files>` (tabs, single quotes, trailing commas, semicolons as needed).

## Verification Commands

```bash
pnpm lint               # Biome lint check across workspace
pnpm verify:examples    # Validate every example app manifest, published-pkg policy, README commands, and configs
pnpm typecheck          # Typecheck docs and all 5 example apps
pnpm build              # Build all 5 example apps
pnpm test               # Unit and fast-check fuzz tests across all apps
pnpm test:fuzz          # 600-trial randomized config/manifest fuzzer + next/vite fast-check suites
pnpm test:e2e           # Offline end-to-end smoke test of every built example
pnpm bench              # Vitest benchmarks for next and vite helpers
```

## VCS Workflow

Use Jujutsu (`jj`) exclusively (never invoke raw `git`):

```bash
jj describe -m "feat: ..."
jj bookmark set main -r @
jj git push --bookmark main
```
