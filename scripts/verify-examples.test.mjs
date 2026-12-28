import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { validateReadmeCommands, verifyAllExamples } from './verify-examples.mjs'

const ROOT_SCRIPTS = ['build', 'test', 'test:e2e', 'typecheck']

function createRepo(t, appDirs, wiredDirs) {
	const root = realpathSync(mkdtempSync(join(tmpdir(), 'verify-examples-')))
	t.after(() => rmSync(root, { recursive: true, force: true }))
	const wiring = wiredDirs.map((dir) => `pnpm --filter @tevm/example-${dir} check`).join(' && ')
	const scripts = Object.fromEntries(ROOT_SCRIPTS.map((name) => [name, wiring]))
	writeFileSync(join(root, 'package.json'), JSON.stringify({ scripts }))
	writeFileSync(join(root, 'README.md'), appDirs.map((dir) => `- \`${dir}\``).join('\n'))
	for (const dir of appDirs) {
		const app = join(root, 'apps', dir)
		mkdirSync(app, { recursive: true })
		writeFileSync(join(app, 'README.md'), 'Run `pnpm dev`.\n')
		writeFileSync(join(app, 'tsconfig.json'), '{}')
		const manifest = {
			name: `@tevm/example-${dir}`,
			version: '0.1.0',
			description: `Standalone ${dir} example`,
			license: 'MIT',
			repository: { directory: `apps/${dir}` },
			private: true,
			scripts: Object.fromEntries([...ROOT_SCRIPTS, 'dev'].map((name) => [name, 'true'])),
			dependencies: { tevm: '^1.0.0' },
		}
		writeFileSync(join(app, 'package.json'), JSON.stringify(manifest))
	}
	return root
}

test('README scripts are checked behind filters and explicit run', () => {
	for (const [command, invocation] of [
		['pnpm --filter @tevm/example-bun ghost', 'pnpm ghost'],
		['pnpm --filter=@tevm/example-bun run ghost', 'pnpm run ghost'],
		['pnpm run config', 'pnpm run config'],
	]) {
		const expected = [`apps/bun/README.md: documents "${invocation}", which is missing from package.json scripts`]
		assert.deepEqual(validateReadmeCommands('bun', `Run \`${command}\`.`, { test: 'true' }), expected)
		assert.deepEqual(validateReadmeCommands('bun', `\`\`\`sh\n${command}\n\`\`\`\n`, { test: 'true' }), expected)
	}
})

test('README prose, builtins and other packages are not reported', () => {
	for (const readme of [
		'Requires pnpm 12.',
		'```sh\npnpm test # needs pnpm 12\n```\n',
		'Run `pnpm config list`, then `pnpm --filter @tevm/example-bun test`.',
		'Run `pnpm --filter @tevm/example-vite preview`.',
	]) {
		assert.deepEqual(validateReadmeCommands('bun', readme, { test: 'true' }), [], readme)
	}
})

test('root wiring for a longer app name does not cover its prefix', (t) => {
	const root = createRepo(t, ['svelte', 'svelte-ethers'], ['svelte-ethers'])
	assert.deepEqual(
		verifyAllExamples(root).errors,
		ROOT_SCRIPTS.map((name) => `package.json: root "${name}" script does not filter "@tevm/example-svelte"`),
	)
})

test('a malformed app manifest is reported while other apps are checked', (t) => {
	const root = createRepo(t, ['bun', 'vite'], ['bun', 'vite'])
	writeFileSync(join(root, 'apps/bun/package.json'), '{')
	rmSync(join(root, 'apps/vite/tsconfig.json'))
	mkdirSync(join(root, 'scripts'))
	const script = join(root, 'scripts/verify-examples.mjs')
	copyFileSync(fileURLToPath(new URL('./verify-examples.mjs', import.meta.url)), script)
	const result = spawnSync(process.execPath, [script, '--json'], { encoding: 'utf8' })
	assert.equal(result.status, 1, result.stderr)
	const report = JSON.parse(result.stdout)
	assert.equal(report.ok, false)
	assert.ok(report.errors.some((error) => error.startsWith('apps/bun/package.json: failed to parse JSON:')))
	assert.ok(report.errors.includes('apps/vite: missing tsconfig.json or jsconfig.json'))
})

test('commands handle quoted short filters, chained scripts, and multiple targets', () => {
	const readme = '~~~sh\n$ pnpm install && pnpm -F "@tevm/example-bun" -F @tevm/example-vite run missing\n~~~'
	const errors = validateReadmeCommands('bun', readme, {})
	assert.equal(errors.length, 1)
	assert.match(errors[0], /"pnpm run missing"/)
	assert.deepEqual(validateReadmeCommands('bun', readme, { missing: 'true' }), [])
})

test('root filters accept quoted names and ignore unrelated commands', (t) => {
	const root = createRepo(t, ['bun'], [])
	const scripts = {
		build: 'pnpm --filter="@tevm/example-bun" build',
		test: 'pnpm -F @tevm/example-bun test',
		'test:e2e': 'echo --filter @tevm/example-bun test:e2e',
		typecheck: false,
	}
	writeFileSync(join(root, 'package.json'), JSON.stringify({ scripts }))
	assert.deepEqual(verifyAllExamples(root).errors, [
		'package.json: root "test:e2e" script does not filter "@tevm/example-bun"',
		'package.json: root "typecheck" script does not filter "@tevm/example-bun"',
	])
})

test('a broken root manifest still allows app validation', (t) => {
	const root = createRepo(t, ['bun'], [])
	writeFileSync(join(root, 'package.json'), '{')
	const report = verifyAllExamples(root)
	assert.equal(report.apps.length, 1)
	assert.equal(report.errors.length, 1)
	assert.match(report.errors[0], /^package.json: failed to parse JSON:/)
})

test('report the exact seed used to run the example mutations', () => {
	const run = (seed) =>
		spawnSync(process.execPath, ['scripts/fuzz.mjs', '--trials', '1', '--seed', seed], {
			encoding: 'utf8',
		})
	const wrapped = run('4294967296')
	assert.equal(wrapped.status, 1)
	assert.match(wrapped.stderr, /Invalid --seed value/)
	const zero = run('0')
	assert.equal(zero.status, 0, zero.stderr)
	assert.match(zero.stdout, /seed=0x0\b/)
})
