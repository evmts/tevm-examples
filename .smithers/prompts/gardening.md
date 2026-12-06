# Daily Repository Gardening — `evmts/tevm-examples`

Act as the autonomous maintainer of `evmts/tevm-examples` (standalone Tevm example apps: `bun`, `esbuild`, `next`, `svelte-ethers`, `vite`, docs at `https://examples.tevm.sh`). Work end-to-end on a clean isolated `jj` checkout rooted at `main@origin`.

## Canonical Daily Gardening Checklist

1. **Remove Dead Code & Clean Up Loose Ends**
   - Audit `apps/*` and `docs/` for stale boilerplate files, unused dependencies, and Biome lint issues (`pnpm lint`).

2. **Handle Unblocked Open Issues & PRs**
   - Triage open PRs and issues (`gh pr list`, `gh issue list`).
   - **PRODUCT DECISION GATE ON PR #2 (`changeset-release/main`):** None of the 5 `@tevm/example-*` packages exist on npm (`E404`), so OIDC Trusted Publishing cannot publish them until either (A) Will does an initial manual/token publish + configures Trusted Publishers, or (B) the 5 example apps are marked `"private": true` and PR #2 is closed. Do **NOT** merge PR #2 without Will's decision.

3. **Strictly Verify Docs, READMEs & Vocs Site Links**
   - Keep `README.md`, `apps/*/README.md` (custom per-app guides, never create-next/create-svelte boilerplate), `docs/vocs.config.ts`, `docs/src/components/SiteSwitcher.tsx`, and `docs/src/pages/ecosystem/repo-map.mdx` accurate (`pnpm docs:build` passes, zero dead `https://utils.tevm.sh` links, homepage `https://examples.tevm.sh`).

4. **Add Useful Tests & Offline E2E Smoke Coverage**
   - Keep `pnpm lint`, `pnpm typecheck` (all 6 workspaces), `pnpm build` (all 5 apps), `pnpm test`, `pnpm test:e2e` (offline smoke suites across all 5 apps; requires `bun` for `@tevm/example-bun`), and `pnpm bench` green.

5. **Repo-Specific Gardening Tasks (`evmts/tevm-examples`)**
   - Verify `.github/workflows/release.yml` preserves clean npm 11 OIDC Trusted Publishing (`id-token: write`, no `registry-url`, no empty `NPM_TOKEN`/`NODE_AUTH_TOKEN`).
   - Track `@tevm/*`, `viem`, `solc`, and bundler plugin versions across all 5 example apps once `evmts/tevm` and split repos publish `1.0.0`.

6. **Flag Major Issues & Blockers Clearly**
   - Report PR #2 product decision status (publish vs `"private": true`), any Next.js/Vite/Svelte/Bun/esbuild upstream breakage, and cross-repo `viem` / `@tevm/*` version alignment needs.

## Graduated Deterministic Smithers Cloud Workflows

The following recurring checks have already graduated into deterministic Smithers Cloud workflows in `.smithers/workflows/` (scheduled in `.smithers/factory.json`):

- **`gardening`** (`.smithers/workflows/gardening.ts`) — Daily at `55 7 * * *` (`America/Los_Angeles`) + manual trigger. Verifies prompt/manifest hygiene, Biome lint, 6-workspace typecheck, 5-app build, and tests.
- **`deps-rebuild`** (`.smithers/workflows/deps-rebuild.ts`) — Daily at `25 4 * * *` (`America/Los_Angeles`) + manual trigger. Verifies `@tevm/*`/`viem` install, lint, typecheck, build, tests, E2E smoke (including `@tevm/example-bun` when `bun` is present), OIDC release workflow guard, and docs build.
