import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { it } from 'node:test'
import { verifyAllExamples } from './verify-examples.mjs'

const wired = ['build', 'test', 'test:e2e', 'typecheck']
const tick = String.fromCharCode(96)

function workspace(t, dirs = ['web']) {
	const dir = mkdtempSync(join(tmpdir(), 'tevm-validation-'))
	t.after(() => rmSync(dir, { recursive: true, force: true }))
	const write = (file, content) => {
		const path = join(dir, file)
		mkdirSync(dirname(path), { recursive: true })
		writeFileSync(path, typeof content === 'string' ? content : JSON.stringify(content))
	}
	const remove = (file) => rmSync(join(dir, file))
	const rootScripts = Object.fromEntries(
		wired.map((task) => [task, dirs.map((name) => `pnpm --filter @tevm/example-${name} ${task}`).join(' && ')]),
	)
	write('package.json', { scripts: rootScripts })
	write('README.md', dirs.map((name) => tick + name + tick).join('\n'))
	mkdirSync(join(dir, 'apps'))
	const app = (name, extra = {}) =>
		write(`apps/${name}/package.json`, {
			name: `@tevm/example-${name}`,
			version: '1.0.0',
			description: 'An example application',
			license: 'MIT',
			repository: { directory: `apps/${name}` },
			publishConfig: { access: 'public' },
			scripts: Object.fromEntries([...wired, 'dev'].map((task) => [task, `run ${task}`])),
			dependencies: { tevm: '^1' },
			...extra,
		})
	for (const name of dirs) {
		app(name)
		write(`apps/${name}/README.md`, 'pnpm run test:e2e')
		write(`apps/${name}/tsconfig.json`, '{/* shared */"include":["src",],}')
	}
	const report = () => verifyAllExamples(dir)
	return { write, remove, app, rootScripts, report, errors: () => report().errors }
}

it('an apps folder containing only files reports zero consumers', (t) => {
	const w = workspace(t, [])
	w.write('apps/README.md', 'index')
	assert.deepEqual(w.report(), { ok: false, appCount: 0, apps: [], errors: ['No example apps found under apps/'] })
})
it('orders summaries by directory, ignoring files and nested directories', (t) => {
	const w = workspace(t, ['z', 'a'])
	w.write('apps/index.txt', '')
	w.write('apps/z/src/file.ts', '')
	const report = w.report()
	assert.equal(report.ok, true)
	assert.equal(report.appCount, 2)
	assert.deepEqual(
		report.apps.map((app) => app.dir),
		['a', 'z'],
	)
})
it('a missing manifest counts as a directory but cannot contribute a summary', (t) => {
	const w = workspace(t, ['first', 'web'])
	w.remove('apps/first/package.json')
	const result = w.report()
	assert.equal(result.appCount, 2)
	assert.deepEqual(
		result.apps.map((a) => a.dir),
		['web'],
	)
	assert.deepEqual(result.errors, ['apps/first: missing package.json'])
})
it('an invalid manifest shape does not cascade into wiring and command errors', (t) => {
	const w = workspace(t)
	w.write('apps/web/package.json', [])
	assert.deepEqual(w.report(), {
		ok: false,
		appCount: 1,
		apps: [],
		errors: ['apps/web/package.json: manifest must be a JSON object'],
	})
})
it('discovery gathers sibling package names before validating the first directory', (t) => {
	const w = workspace(t, ['a', 'z'])
	w.app('a', { devDependencies: { renamed: '^1' } })
	w.app('z', { name: 'renamed' })
	assert.equal(
		w.errors()[0],
		'apps/a/package.json: devDependencies must not depend on another example package "renamed"',
	)
})
it('a range mismatch cites the first directory alphabetically even if created last', (t) => {
	const w = workspace(t, ['z', 'a'])
	w.app('a', { dependencies: { tevm: '^3' } })
	assert.deepEqual(w.errors(), ['apps/z/package.json: dependencies.tevm uses ^1, expected ^3 from apps/a/dependencies'])
})
it('missing root commands generate separate diagnostics for every required task', (t) => {
	const w = workspace(t)
	w.write('package.json', {})
	assert.deepEqual(
		w.errors(),
		wired.map((task) => `package.json: root "${task}" script does not filter "@tevm/example-web"`),
	)
})
it('a filter for one package cannot cover a different app in the same task', (t) => {
	const w = workspace(t, ['web', 'console'])
	w.write('package.json', { scripts: { ...w.rootScripts, build: 'pnpm --filter @tevm/example-web build' } })
	assert.deepEqual(w.errors(), ['package.json: root "build" script does not filter "@tevm/example-console"'])
})
it('a plain-text mention does not substitute for the documented app directory token', (t) => {
	const w = workspace(t)
	w.write('README.md', 'web is an example')
	assert.deepEqual(w.errors(), ['README.md: root README does not document example app "web"'])
})
it('missing and empty README files produce distinct diagnostics', (t) => {
	const w = workspace(t, ['a', 'b'])
	w.remove('apps/a/README.md')
	w.write('apps/b/README.md', '')
	assert.deepEqual(w.errors(), ['apps/a: missing README.md', 'apps/b/README.md: README is empty'])
})
it('relative links resolve from the app directory after stripping their fragment', (t) => {
	const w = workspace(t)
	w.write('apps/web/docs/guide.md', '# Setup')
	w.write('apps/web/README.md', '[guide](docs/guide.md#setup) [home](../../README.md)')
	assert.deepEqual(w.errors(), [])
})
it('broken local links preserve the original fragment in diagnostics', (t) => {
	const w = workspace(t)
	w.write('apps/web/README.md', '[guide](docs/unknown.md#run)')
	assert.deepEqual(w.errors(), ['apps/web/README.md: broken local link "docs/unknown.md#run"'])
})
it('external, mail and in-page references are not probed as filesystem paths', (t) => {
	const w = workspace(t)
	w.write('apps/web/README.md', '[remote](https://example.invalid/) [note](#note) [email](mailto:a@example.invalid)')
	assert.deepEqual(w.errors(), [])
})
it('README command and link failures are both retained when a config also fails', (t) => {
	const w = workspace(t)
	w.write('apps/web/README.md', 'pnpm lint\n[more](missing.md)')
	w.write('apps/web/tsconfig.json', { include: 42 })
	const errors = w.errors()
	assert.equal(errors.length, 3)
	assert.match(errors[0], /pnpm lint/)
	assert.match(errors[1], /missing.md/)
	assert.match(errors[2], /include must be/)
})
it('falls back to a commented jsconfig when there is no TypeScript config', (t) => {
	const w = workspace(t)
	w.remove('apps/web/tsconfig.json')
	w.write('apps/web/jsconfig.json', '// JavaScript only\n{"compilerOptions":{},}')
	assert.deepEqual(w.report().apps, [
		{ dir: 'web', name: '@tevm/example-web', scripts: 5, configFile: 'jsconfig.json' },
	])
	assert.deepEqual(w.errors(), [])
})
it('invalid tsconfig is not masked by a valid jsconfig in the same app', (t) => {
	const w = workspace(t)
	w.write('apps/web/tsconfig.json', '{/* missing')
	w.write('apps/web/jsconfig.json', {})
	assert.deepEqual(w.errors(), ['apps/web/tsconfig.json: failed to parse JSONC: Unterminated block comment'])
	assert.equal(w.report().apps[0].configFile, 'tsconfig.json')
})
it('a missing config has a null summary field while manifest metadata is retained', (t) => {
	const w = workspace(t)
	w.remove('apps/web/tsconfig.json')
	const report = w.report()
	assert.equal(report.apps[0].configFile, null)
	assert.deepEqual(report.errors, ['apps/web: missing tsconfig.json or jsconfig.json'])
})
it('the script count includes app-specific commands that appear in the guide', (t) => {
	const w = workspace(t)
	w.app('web', { scripts: Object.fromEntries([...wired, 'dev', 'preview'].map((name) => [name, 'tool'])) })
	w.write('apps/web/README.md', 'pnpm preview')
	assert.deepEqual(w.errors(), [])
	assert.equal(w.report().apps[0].scripts, 6)
})
it('a JSONC parse failure is isolated to the affected app and scanning continues', (t) => {
	const w = workspace(t, ['a', 'b'])
	w.write('apps/a/tsconfig.json', '{')
	w.remove('apps/b/README.md')
	const report = w.report()
	assert.deepEqual(
		report.apps.map((app) => app.dir),
		['a', 'b'],
	)
	assert.match(report.errors[0], /^apps\/a\/tsconfig.json: failed to parse JSONC/)
	assert.equal(report.errors[1], 'apps/b: missing README.md')
})
it('rechecking after repairs recomputes dependency and README state from disk', (t) => {
	const w = workspace(t)
	w.app('web', { dependencies: { tevm: 'latest' } })
	w.write('apps/web/README.md', 'pnpm missing')
	const before = w.report()
	w.app('web')
	w.write('apps/web/README.md', 'pnpm dev')
	assert.equal(w.report().ok, true)
	assert.equal(before.ok, false)
	assert.equal(before.errors.length, 2)
})
