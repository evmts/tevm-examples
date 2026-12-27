import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
	checkTevmRangeConsistency,
	parseJsonc,
	isPublishedTevmRange as published,
	validateExampleConfig,
	validateExampleManifest,
	validateReadmeCommands,
} from './verify-examples.mjs'

describe('JSONC scanning', () => {
	it('requires source text instead of implicitly stringifying an object', () => {
		assert.throws(() => parseJsonc({}), { name: 'TypeError', message: 'JSONC input must be a string' })
	})
	it('ends a line comment at a bare carriage return', () => {
		assert.deepEqual(parseJsonc('[1,// obsolete\r2]'), [1, 2])
	})
	it('accepts a final line comment without a final newline', () => {
		assert.deepEqual(parseJsonc('{"ok":true}// done'), { ok: true })
	})
	it('a line comment ignores block-comment delimiters and a dangling quote', () => {
		assert.equal(parseJsonc('// /* "\n42'), 42)
	})
	it('a block comment can span lines containing a line comment and unmatched braces', () => {
		assert.deepEqual(parseJsonc('[1,/*\n// } ]\n*/2]'), [1, 2])
	})
	it('adjacent block comments preserve a pending trailing comma', () => {
		assert.deepEqual(parseJsonc('[true,/**//**/]'), [true])
	})
	it('an inner trailing comma is independent of the delimiter between outer items', () => {
		assert.deepEqual(parseJsonc('[{"n":1,},[2,],3,]'), [{ n: 1 }, [2], 3])
	})
	it('a comment before a real next member does not delete the separator', () => {
		assert.deepEqual(parseJsonc('{"first":1,/*gap*/"second":2}'), { first: 1, second: 2 })
	})
	it('a comment between a key and colon does not affect the decoded key', () => {
		assert.deepEqual(parseJsonc('{"a"/* type */:/* note */false}'), { a: false })
	})
	it('string delimiters escaped after an odd run of slashes stay inside the string', () => {
		const value = 'note\\" //still literal /*yes*/'
		assert.equal(parseJsonc(`${JSON.stringify(value)} //outside`), value)
	})
	it('an even run of backslashes before a closing quote ends the string', () => {
		const value = 'C:\\projects\\'
		assert.deepEqual(parseJsonc(`[${JSON.stringify(value)},/*comment*/]`), [value])
	})
	it('escaped solidus pairs decode to literal slashes without starting a comment', () => {
		assert.equal(parseJsonc('"https:\\/\\/example.invalid"'), 'https://example.invalid')
	})
	it('comment-like syntax in a property name is left intact', () => {
		assert.deepEqual(parseJsonc('{"//":1,"/*":2,"*/":3,}'), { '//': 1, '/*': 2, '*/': 3 })
	})
	it('a trailing comma after an escaped quote removes only the comma', () => {
		assert.deepEqual(parseJsonc('["a\\"",]'), ['a"'])
	})
	it('retains a string containing comma-close sequences as the last element', () => {
		assert.deepEqual(parseJsonc('["text,] and ,}",]'), ['text,] and ,}'])
	})
	it('rejects comments-only input instead of supplying an empty configuration', () => {
		assert.throws(() => parseJsonc('/* heading */\n// end'), SyntaxError)
	})
	it('an unterminated comment inside a trailing-comma region is still reported', () => {
		assert.throws(() => parseJsonc('[1,/* unfinished ]'), {
			name: 'SyntaxError',
			message: 'Unterminated block comment',
		})
	})
	it('a trailing comma cannot conceal a missing middle element', () => {
		assert.throws(() => parseJsonc('[1, /*missing*/ ,]'), SyntaxError)
	})
	it('does not erase a sole comma in a commented empty object', () => {
		assert.throws(() => parseJsonc('{/*none*/, /*none*/}'), SyntaxError)
	})
	it('comments cannot join the two halves of a keyword', () => {
		assert.throws(() => parseJsonc('{"strict":tr/**/ue}'), SyntaxError)
	})
	it('comments cannot complete a split exponent', () => {
		assert.throws(() => parseJsonc('[1e/* exponent */+2]'), SyntaxError)
	})
	it('requires a separator between adjacent commented object members', () => {
		assert.throws(() => parseJsonc('{"a":1/*gap*/"b":2}'), SyntaxError)
	})
	it('a literal newline in a string is still a JSON syntax error', () => {
		assert.throws(() => parseJsonc('["a\nb"]'), SyntaxError)
	})
	it('keeps negative zero and fractional exponent values through comment removal', () => {
		assert.deepEqual(parseJsonc('[/*zero*/-0,1.25e-2,]'), [-0, 0.0125])
	})
	it('parses a scalar root before the separate config shape check', () => {
		const value = parseJsonc('/* header */ null')
		assert.equal(value, null)
		assert.deepEqual(validateExampleConfig('web', 'jsconfig.json', value), [
			'apps/web/jsconfig.json: config must be a JSON object',
		])
	})
})

describe('published range grammar', () => {
	it('accepts major and major.minor shorthand alongside full versions', () => {
		assert.ok(['^1', '^1.2', '^1.2.3'].every(published))
	})
	it('rejects a prerelease suffix on an incomplete core version', () => {
		assert.equal(published('^1.2-rc.1'), false)
	})
	it('requires all components after each release separator', () => {
		for (const range of ['^1.', '^1..2', '^1.2.', '^1.2.3.4']) assert.equal(published(range), false, range)
	})
	it('excludes zero-padded numeric components at any release position', () => {
		for (const range of ['^01', '^1.01', '^1.2.03']) assert.equal(published(range), false, range)
	})
	it('distinguishes numeric prerelease identifiers from alphanumeric identifiers beginning with zeros', () => {
		assert.equal(published('^0.0.0-next.01'), false)
		assert.equal(published('^0.0.0-next.01a'), true)
	})
	it('allows zero-padded build metadata after a prerelease', () => {
		assert.equal(published('^0.0.0-dev.0+build.0001'), true)
	})
	it('keeps hyphens inside identifiers instead of splitting them as range syntax', () => {
		assert.equal(published('^1.2.3-next-build.7+linux-x64'), true)
	})
	it('rejects empty identifiers in prerelease and build sequences', () => {
		for (const range of ['^1.2.3-rc..2', '^1.2.3+.abc', '^1.2.3-rc+build.'])
			assert.equal(published(range), false, range)
	})
	it('allows exactly one build separator', () => {
		assert.equal(published('^1.2.3+build+extra'), false)
	})
	it('requires ASCII characters in version identifiers', () => {
		assert.equal(published('^1.2.3-β'), false)
		assert.equal(published('^1.2.3+a_b'), false)
	})
	it('trims surrounding whitespace without admitting internal spaces', () => {
		assert.equal(published(' \t^1.2.3\n'), true)
		assert.equal(published('^ 1.2.3'), false)
	})
	it('rejects compound comparator ranges even when both sides are published', () => {
		for (const range of ['^1.2.3 || ^2.0.0', '^1.2.3 <2.0.0', '^1.2.3 - 1.3.0'])
			assert.equal(published(range), false, range)
	})
	it('does not coerce array or boxed-string values into a comparator', () => {
		assert.equal(published(['^1']), false)
		assert.equal(published(Object('^1')), false)
	})
})

const scripts = { build: 'build', dev: 'start', test: 'unit', 'test:e2e': 'smoke', typecheck: 'check' }
const manifest = (extra = {}) => ({
	name: '@tevm/example-web',
	version: '0.1.0',
	description: 'Sample web application',
	license: 'MIT',
	repository: { directory: 'apps/web' },
	private: true,
	scripts,
	dependencies: { tevm: '^1' },
	...extra,
})
const check = (extra, known) => validateExampleManifest('web', manifest(extra), known)
const message = (text) => `apps/web/package.json: ${text}`

describe('manifest diagnostics', () => {
	it('short-circuits non-object manifests to a single path-qualified error', () => {
		assert.deepEqual(validateExampleManifest('web', []), [message('manifest must be a JSON object')])
	})
	it('reports all metadata problems in field order before command and dependency errors', () => {
		const errors = check({
			name: 'web',
			version: '0.1',
			description: 'short',
			license: 'ISC',
			repository: null,
			private: false,
			scripts: { ...scripts, build: '' },
			dependencies: {},
		})
		assert.equal(errors.length, 8)
		for (const [i, part] of [
			'name must',
			'invalid semver',
			'description',
			'license',
			'repository.directory',
			'private must be true',
			'missing required script "build"',
			'must depend',
		].entries())
			assert.ok(errors[i].startsWith(message(part)), errors[i])
	})
	it('accepts a prerelease app version independently of the dependency comparator format', () => {
		assert.deepEqual(check({ version: '2.0.1-beta.1' }), [])
		assert.match(check({ version: '^2.0.1' })[0], /invalid semver/)
	})
	it('description length excludes surrounding whitespace at the ten-character boundary', () => {
		assert.equal(check({ description: ' 123456789 ' }).length, 1)
		assert.deepEqual(check({ description: ' 1234567890 ' }), [])
	})
	it('a directory match requires the full apps path, not a suffix match', () => {
		assert.deepEqual(check({ repository: { directory: 'other/apps/web' } }), [
			message('repository.directory must equal "apps/web"'),
		])
	})
	it('requires the boolean private flag even when no publish configuration is present', () => {
		for (const value of [undefined, false, 'true', 1]) {
			assert.deepEqual(check({ private: value }), [message('private must be true')])
		}
	})

	it('rejects publication settings on a private example', () => {
		for (const publishConfig of [{ access: 'public' }, { access: 'restricted' }, {}]) {
			assert.deepEqual(check({ publishConfig }), [message('publishConfig must be omitted')])
		}
	})
	it('an optional TEVM consumer can satisfy the dependency requirement by itself', () => {
		assert.deepEqual(check({ dependencies: undefined, optionalDependencies: { '@tevm/common': '^0.1' } }), [])
	})
	it('near-matching package names do not satisfy the TEVM requirement', () => {
		assert.deepEqual(check({ dependencies: { 'tevm-utils': '^1', '@tevmish/lib': '^2' } }), [
			message('must depend on at least one tevm / @tevm/* package'),
		])
	})
	it('a malformed TEVM declaration reports both its range and type but not an absent package', () => {
		assert.deepEqual(check({ dependencies: { tevm: null } }), [
			message('dependencies.tevm must use a published caret range'),
			message('dependencies.tevm has empty/non-string version range'),
		])
	})
	it('an empty unrelated dependency is invalid even alongside a valid TEVM dependency', () => {
		assert.deepEqual(check({ devDependencies: { helper: '  ' } }), [
			message('devDependencies.helper has empty/non-string version range'),
		])
	})
	it('a valid third-party tilde comparator is exempt from TEVM caret policy', () => {
		assert.deepEqual(check({ peerDependencies: { viem: '~2.0.0' } }), [])
	})
	it('detects an unscoped cross-app name supplied by discovery', () => {
		assert.deepEqual(check({ optionalDependencies: { sibling: '1.0.0' } }, new Set(['sibling'])), [
			message('optionalDependencies must not depend on another example package "sibling"'),
		])
	})
	it('prohibits example-prefixed dependencies even if discovery has no sibling manifest', () => {
		assert.deepEqual(check({ peerDependencies: { '@tevm/example-other': '^1' } }), [
			message('peerDependencies must not depend on another example package "@tevm/example-other"'),
		])
	})
	it('reports both a local link and an invalid TEVM comparator on the same declaration', () => {
		assert.deepEqual(check({ devDependencies: { '@tevm/core': '  file:../core' } }), [
			message('devDependencies.@tevm/core must use a published caret range'),
			message('devDependencies.@tevm/core uses forbidden local link "  file:../core"'),
		])
	})
	it('workspace links to third-party packages remain forbidden after trimming', () => {
		assert.deepEqual(check({ peerDependencies: { helper: ' workspace:^ ' } }), [
			message('peerDependencies.helper uses forbidden " workspace:^ " link (examples must use published npm ranges)'),
		])
	})
	it('a cross-app workspace link yields independent range, link and sibling diagnostics', () => {
		const errors = check({ optionalDependencies: { '@tevm/example-next': 'workspace:*' } })
		assert.equal(errors.length, 3)
		assert.match(errors[0], /caret/)
		assert.match(errors[1], /forbidden/)
		assert.match(errors[2], /another example/)
	})
	it('a non-object dependency section cannot suppress checks on later sections', () => {
		assert.deepEqual(check({ dependencies: false, peerDependencies: { tevm: '^2' } }), [])
	})
	it('invalid scripts in otherwise valid manifests are diagnosed in declaration order', () => {
		const invalid = { ...scripts, typecheck: false, dev: '  ', test: null }
		assert.deepEqual(
			check({ scripts: invalid }),
			['dev', 'test', 'typecheck'].map((name) => message(`missing required script "${name}"`)),
		)
	})
})

describe('dependency consistency', () => {
	const pair = (first, second) =>
		checkTevmRangeConsistency([
			['left', { dependencies: first }],
			['right', { peerDependencies: second }],
		])
	it('ignores whitespace differences without changing the original dependency declarations', () => {
		const first = Object.freeze({ tevm: ' ^2\t' })
		assert.deepEqual(pair(first, { tevm: '^2' }), [])
		assert.equal(first.tevm, ' ^2\t')
	})
	it('compares exact declarations rather than overlapping major-version intervals', () => {
		assert.deepEqual(pair({ tevm: '^1' }, { tevm: '^1.0.0' }), [
			'apps/right/package.json: peerDependencies.tevm uses ^1.0.0, expected ^1 from apps/left/dependencies',
		])
	})
	it('checks two sections of the same app against the first section in policy order', () => {
		const pkg = { optionalDependencies: { tevm: '^3' }, devDependencies: { tevm: '^1' } }
		assert.deepEqual(checkTevmRangeConsistency([['web', pkg]]), [
			'apps/web/package.json: optionalDependencies.tevm uses ^3, expected ^1 from apps/web/devDependencies',
		])
	})
	it('an invalid earlier declaration cannot become the reference range', () => {
		const inputs = [
			['a', { dependencies: { tevm: 'latest' } }],
			['b', { devDependencies: { tevm: '^1' } }],
			['c', { dependencies: { tevm: '^2' } }],
		]
		assert.deepEqual(checkTevmRangeConsistency(inputs), [
			'apps/c/package.json: dependencies.tevm uses ^2, expected ^1 from apps/b/devDependencies',
		])
	})
	it('skips invalid later comparators so they are reported only by the manifest validator', () => {
		assert.deepEqual(pair({ tevm: '^1' }, { tevm: 'workspace:*' }), [])
	})
	it('tracks the scoped library and the umbrella package separately across consumers', () => {
		const a = { tevm: '^1', '@tevm/common': '^2' }
		const b = { tevm: '^1', '@tevm/common': '^3' }
		assert.deepEqual(pair(a, b), [
			'apps/right/package.json: peerDependencies.@tevm/common uses ^3, expected ^2 from apps/left/dependencies',
		])
	})
	it('does not enforce shared versions for non-TEVM dependencies', () => {
		assert.deepEqual(pair({ react: '^18' }, { react: '^19' }), [])
	})
	it('skips an absent manifest and continues comparison across the gap', () => {
		const issues = checkTevmRangeConsistency(
			new Map([
				['first', { dependencies: { tevm: '^1' } }],
				['missing', null],
				['next', { dependencies: { tevm: '^3' } }],
			]),
		)
		assert.equal(issues.length, 1)
		assert.match(issues[0], /expected \^1 from apps\/first/)
	})
	it('reports separate conflicting packages in declaration order', () => {
		const errors = pair({ tevm: '^1', '@tevm/node': '^2' }, { '@tevm/node': '^3', tevm: '^4' })
		assert.equal(errors.length, 2)
		assert.match(errors[0], /peerDependencies\.@tevm\/node/)
		assert.match(errors[1], /peerDependencies\.tevm/)
	})
})

describe('config shapes', () => {
	const validate = (value) => validateExampleConfig('view', 'jsconfig.json', value)
	it('accepts omitted fields when the configuration inherits a base', () => {
		assert.deepEqual(validate({ extends: '../../tsconfig.json' }), [])
	})
	it('retains ordinary path mappings and distinct inclusion and exclusion arrays', () => {
		assert.deepEqual(
			validate({ compilerOptions: { paths: { '~/*': ['./src/*'] } }, include: ['src/**/*.ts'], exclude: ['out/**'] }),
			[],
		)
	})
	it('allows explicit empty arrays for file selection', () => {
		assert.deepEqual(validate({ include: [], exclude: [] }), [])
	})
	it('reports all invalid fields with their exact config path', () => {
		assert.deepEqual(validate({ compilerOptions: null, include: [1], exclude: 'vendor' }), [
			'apps/view/jsconfig.json: compilerOptions must be an object',
			'apps/view/jsconfig.json: include must be a string array',
			'apps/view/jsconfig.json: exclude must be a string array',
		])
	})
	it('distinguishes an absent compilerOptions field from an explicit null', () => {
		assert.deepEqual(validate({ compilerOptions: undefined }), [])
		assert.deepEqual(validate({ compilerOptions: null }), [
			'apps/view/jsconfig.json: compilerOptions must be an object',
		])
	})
	it('flags the whole path list once if multiple non-string members follow valid paths', () => {
		assert.deepEqual(validate({ exclude: ['out', {}, 2] }), ['apps/view/jsconfig.json: exclude must be a string array'])
	})
})

describe('documented commands', () => {
	const check = (text, declared = scripts) => validateReadmeCommands('web', text, declared)
	it('rejects a whitespace-only document before scanning its commands', () => {
		assert.deepEqual(check('  \t\r\n'), ['apps/web/README.md: README is empty'])
	})
	it('maps the explicit run form to the script name for diagnostics', () => {
		assert.deepEqual(check('pnpm run test:smoke'), [
			'apps/web/README.md: documents "pnpm test:smoke", which is missing from package.json scripts',
		])
	})
	it('recognizes numbers, underscores and hyphens in documented script names', () => {
		assert.deepEqual(check('pnpm do-build_2', { 'do-build_2': 'tool' }), [])
		assert.equal(check('pnpm do-build_2', { do: 'other' }).length, 1)
	})
	it('checks all missing commands on a line in their original order', () => {
		const errors = check('pnpm first && pnpm dev && pnpm run last')
		assert.equal(errors.length, 2)
		assert.match(errors[0], /pnpm first/)
		assert.match(errors[1], /pnpm last/)
	})
	it('does not require package-manager built-ins to be redeclared as scripts', () => {
		assert.deepEqual(check('pnpm i\npnpm add viem\npnpm exec vitest run\npnpm dlx tool\npnpm why viem', null), [])
	})
	it('does not mistake a leading workspace flag for a script', () => {
		assert.deepEqual(check('pnpm --filter @tevm/example-web build'), [])
	})
	it('reports commands backed by non-string script declarations', () => {
		assert.equal(check('pnpm lint', { lint: false }).length, 1)
	})
	it('script names remain case sensitive', () => {
		assert.equal(check('pnpm Build').length, 1)
	})
	it('skips filesystem checks when only README command text is supplied', () => {
		assert.deepEqual(check('[guide](missing.md)\npnpm run test:e2e'), [])
	})
})
