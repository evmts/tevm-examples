import { Flow } from '@smthrs/flow'
import { Node } from '@smthrs/plan'
import { CiJob } from '@smthrs/sandbox'
import { Schema } from 'effect'

const depsBuildAndE2e = CiJob.make('deps-build-and-e2e', {
	steps: [
		{
			name: 'install-lint-typecheck-build',
			run: 'pnpm install --frozen-lockfile && pnpm lint && pnpm typecheck && pnpm build && pnpm test',
			timeoutSeconds: 480,
		},
		{
			name: 'e2e-smoke-suites',
			run: 'if command -v bun >/dev/null 2>&1; then pnpm test:e2e; else pnpm --filter @tevm/example-esbuild test:e2e && pnpm --filter @tevm/example-next test:e2e && pnpm --filter @tevm/example-svelte-ethers test:e2e && pnpm --filter @tevm/example-vite test:e2e; fi',
			timeoutSeconds: 420,
		},
	],
})

const oidcAndDocsHygiene = CiJob.make('oidc-and-docs-hygiene', {
	steps: [
		{
			name: 'verify-oidc-and-links',
			run: 'test -s .github/workflows/release.yml && grep -q "id-token: write" .github/workflows/release.yml && ! grep -q "registry-url:" .github/workflows/release.yml && ! grep -q "NPM_TOKEN" .github/workflows/release.yml && ! grep -rn "utils.tevm.sh" docs/ README.md',
			timeoutSeconds: 60,
		},
		{
			name: 'build-docs-site',
			run: 'pnpm install --frozen-lockfile && pnpm docs:build',
			timeoutSeconds: 300,
		},
	],
})

export default Flow.make('deps-rebuild', {
	description:
		'Daily @tevm/* and viem dependency rebuild, 5-app E2E smoke, OIDC release workflow guard, and docs build check for evmts/tevm-examples.',
	capabilities: ['sandbox:job'],
	modelInvocable: true,
	payload: {
		run: Schema.String,
		repo: Schema.String,
		sha: Schema.String,
		ref: Schema.String,
		event: Schema.String,
	},
	success: Schema.Struct({
		depsBuildAndE2e: CiJob.Result,
		oidcAndDocsHygiene: CiJob.Result,
	}),
	body: (target) =>
		Node.all({
			depsBuildAndE2e: depsBuildAndE2e.call(target),
			oidcAndDocsHygiene: oidcAndDocsHygiene.call(target),
		}),
})
