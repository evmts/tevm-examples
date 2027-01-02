import assert from 'node:assert/strict'
import { it } from 'node:test'
import {
	checkTevmRangeConsistency,
	isPublishedTevmRange,
	parseJsonc,
	validateExampleConfig,
	validateExampleManifest,
	validateReadmeCommands,
} from './verify-examples.mjs'

const sections = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']
const tasks = ['build', 'dev', 'test', 'test:e2e', 'typecheck']
const base = {
	name: '@tevm/example-a',
	version: '1.0.0',
	description: 'Example application',
	license: 'MIT',
	private: true,
	repository: { directory: 'apps/a' },
	scripts: Object.fromEntries(tasks.map((t) => [t, 'tool'])),
}
const diagnostics = (deps) => validateExampleManifest('a', { ...base, ...deps })
const literal = ['', '\t', '\r\n', '雪', '//', '"]', '/*', '*/', '\\', '😀', ',}', ',]']
const comments = [' ', '\n// ignored\r\n', '/**/', '/*line\n */', '/* a *//* b */']
const draw = (seed) => {
	let state = seed
	return (values) => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0
		return values[state % values.length]
	}
}
const trialCount = 300

it('property: decorating every legal token gap in nested JSON preserves its parsed value', () => {
	const pick = draw(11)
	for (let i = 0; i < trialCount; i++) {
		const key = pick(literal) + pick(literal)
		const value = pick(literal) + pick(literal) + pick(literal)
		const tokens = [
			'{',
			JSON.stringify(key),
			':',
			'[',
			JSON.stringify(value),
			',',
			String(i),
			',',
			'{',
			'"ok"',
			':',
			'true',
			',',
			'}',
			',',
			']',
			',',
			'}',
		]
		const decorated = tokens.map((token) => pick(comments) + token).join('') + pick(comments)
		assert.deepEqual(parseJsonc(decorated), { [key]: [value, i, { ok: true }] }, decorated)
	}
})

it('property: comments do not make missing commas between nested objects valid', () => {
	const pick = draw(12)
	for (let i = 0; i < trialCount; i++) {
		const pair = [{ key: pick(literal) }, [pick(literal), i]]
		const [a, b] = pair.map((value) => JSON.stringify(value))
		const gap = pick(comments) + pick(comments)
		assert.deepEqual(parseJsonc(`[${a},${gap}${b}]`), pair)
		assert.throws(() => parseJsonc(`[${a}${gap}${b}]`), SyntaxError)
	}
})

it('property: every combination of invalid config fields reports precisely its affected keys', () => {
	const keys = ['compilerOptions', 'include', 'exclude']
	for (let mask = 0; mask < 8; mask++) {
		const expected = keys.filter((_, i) => mask & (1 << i))
		const value = Object.fromEntries(
			keys.map((key, i) => [key, expected.includes(key) ? null : i === 0 ? {} : ['src']]),
		)
		const errors = validateExampleConfig('a', 'tsconfig.json', value)
		assert.deepEqual(
			errors.map((error) => error.split(': ')[1].split(' ')[0]),
			expected,
		)
	}
})

it('property: a single path type error cannot be hidden at any position by surrounding valid globs', () => {
	const pick = draw(13)
	for (let i = 0; i < trialCount; i++) {
		const list = Array.from({ length: 1 + (i % 32) }, () => pick(literal))
		const field = pick(['include', 'exclude'])
		const index = pick([...list.keys()])
		list[index] = pick([null, 42, false, [], {}])
		assert.deepEqual(validateExampleConfig('a', 'tsconfig.json', { [field]: list }), [
			`apps/a/tsconfig.json: ${field} must be a string array`,
		])
	}
})

it('property: valid prerelease and build identifiers obey different numeric leading-zero rules', () => {
	for (let n = 0; n < trialCount; n++) {
		const version = `^0.1.${n}`
		const digits = `0${n}`
		assert.equal(isPublishedTevmRange(`${version}-rc.${digits}`), false)
		assert.equal(isPublishedTevmRange(`${version}+${digits}`), true)
		assert.equal(isPublishedTevmRange(`${version}-${digits}dev`), true)
	}
})

it('property: switching one dependency between sections retains the same policy reasons', () => {
	const pick = draw(14)
	for (let i = 0; i < trialCount; i++) {
		const name = pick(['tevm', 'third-party', '@tevm/node', '@tevm/example-foo'])
		const range = pick(['^1', 'latest', null, 'workspace:*', 'link:../local', ''])
		const reports = sections.map((section) =>
			diagnostics({ [section]: { [name]: range } }).map((error) => error.replace(section, 'SECTION')),
		)
		for (const report of reports) assert.deepEqual(report, reports[0])
	}
})

it('property: every combination of populated dependency sections satisfies the consumer rule exactly once', () => {
	for (let mask = 0; mask < 16; mask++) {
		const deps = Object.fromEntries(
			sections.map((section, i) => [section, mask & (1 << i) ? { '@tevm/node': '^1' } : { viem: '^2' }]),
		)
		const issues = diagnostics(deps)
		assert.deepEqual(
			issues,
			mask === 0 ? ['apps/a/package.json: must depend on at least one tevm / @tevm/* package'] : [],
		)
	}
})

it('property: declaration consistency is independent of traversal direction for valid ranges', () => {
	const pick = draw(15)
	for (let i = 0; i < trialCount; i++) {
		const entries = Array.from({ length: i % 10 }, (_, j) => [
			`app${j}`,
			{ [pick(sections)]: { tevm: pick(['^1', ' ^1 ', '^1.0', '^2']) } },
		])
		const distinct = new Set(entries.map(([, pkg]) => Object.values(pkg)[0].tevm.trim()))
		const agrees = distinct.size <= 1
		assert.equal(checkTevmRangeConsistency(entries).length === 0, agrees)
		assert.equal(checkTevmRangeConsistency(entries.toReversed()).length === 0, agrees)
	}
})

it('property: each package keeps its original baseline through interleaved declarations', () => {
	const pick = draw(16)
	const names = ['tevm', '@tevm/node', '@tevm/common']
	for (let i = 0; i < trialCount; i++) {
		const input = Array.from({ length: 15 }, (_, j) => [
			`app${j}`,
			{ [pick(sections)]: { [pick(names)]: pick(['^1', '^2', '^3']) } },
		])
		const full = checkTevmRangeConsistency(input)
		const separate = names.flatMap((name) =>
			checkTevmRangeConsistency(input.filter(([, pkg]) => Object.hasOwn(Object.values(pkg)[0], name))),
		)
		assert.deepEqual(full.toSorted(), separate.toSorted())
	}
})

it('exhaustive: interleaved conflicts cite the first valid occurrence of their own package in scan order', () => {
	// Four sites, two names per site. Vary all eight slots independently (4^8).
	// Keep traversal order explicit, including opposite key orders within sections.
	const slots = [
		['z', 'dependencies', 'tevm'],
		['z', 'dependencies', '@tevm/node'],
		['z', 'optionalDependencies', '@tevm/node'],
		['z', 'optionalDependencies', 'tevm'],
		['a', 'devDependencies', '@tevm/node'],
		['a', 'devDependencies', 'tevm'],
		['a', 'peerDependencies', 'tevm'],
		['a', 'peerDependencies', '@tevm/node'],
	]
	// Leading zeros invalidate numeric prerelease identifiers, but distinguish
	// two valid build strings. Classify these fixtures independently of the parser.
	const choices = [
		{},
		{ raw: '^1.0.0-rc.01+01' },
		{ raw: ' \t^1.0.0-rc.1+01 ', normalized: '^1.0.0-rc.1+01' },
		{ raw: '^1.0.0-rc.1+1', normalized: '^1.0.0-rc.1+1' },
	]
	for (let mask = 0; mask < choices.length ** slots.length; mask++) {
		const vector = mask.toString(choices.length).padStart(slots.length, '0')
		// Manifest iteration follows the caller, section iteration follows policy.
		const manifests = new Map([
			['z', { optionalDependencies: {}, dependencies: {} }],
			['a', { peerDependencies: {}, devDependencies: {} }],
		])
		const valid = []
		for (const [i, [dir, section, name]] of slots.entries()) {
			const { raw, normalized } = choices[Number(vector[i])]
			if (raw !== undefined) manifests.get(dir)[section][name] = raw
			if (normalized !== undefined) valid.push({ dir, section, name, range: normalized })
		}
		// A batch oracle searches the whole input for each occurrence. It has no
		// mutable baseline that a later agreement or conflict could overwrite.
		const expected = []
		for (const { dir, section, name, range } of valid) {
			const first = valid.find((item) => item.name === name)
			if (range !== first.range) {
				expected.push(
					`apps/${dir}/package.json: ${section}.${name} uses ${range}, expected ${first.range} from apps/${first.dir}/${first.section}`,
				)
			}
		}
		assert.deepEqual(checkTevmRangeConsistency(manifests), expected, `range choices ${vector}`)
	}
})

it('repairing the earliest malformed range moves the baseline and can introduce new conflicts', () => {
	const deps = {
		dependencies: { '@tevm/node': ['^2'], '@tevmish/node': '^7' },
		devDependencies: { '@tevm/node': '^1' },
	}
	const manifests = [
		['a', deps],
		[
			'b',
			{
				peerDependencies: { '@tevm/node': '^2', '@tevmish/node': '^8' },
				optionalDependencies: { '@tevm/node': '^1' },
			},
		],
	]
	assert.deepEqual(diagnostics(deps), [
		'apps/a/package.json: dependencies.@tevm/node must use a published caret range',
		'apps/a/package.json: dependencies.@tevm/node has empty/non-string version range',
	])
	assert.deepEqual(checkTevmRangeConsistency(manifests), [
		'apps/b/package.json: peerDependencies.@tevm/node uses ^2, expected ^1 from apps/a/devDependencies',
	])

	deps.dependencies['@tevm/node'] = ' ^2 '
	assert.deepEqual(diagnostics(deps), [])
	assert.deepEqual(checkTevmRangeConsistency(manifests), [
		'apps/a/package.json: devDependencies.@tevm/node uses ^1, expected ^2 from apps/a/dependencies',
		'apps/b/package.json: optionalDependencies.@tevm/node uses ^1, expected ^2 from apps/a/dependencies',
	])
})

it('property: successive valid repairs remove exactly the affected range diagnostics', () => {
	const pick = draw(17)
	for (let i = 0; i < trialCount; i++) {
		const first = pick(['^1', '^2', '^3'])
		const entries = Array.from({ length: 10 }, (_, j) => [
			`app${j}`,
			{ dependencies: { tevm: j === 0 ? first : pick(['^1', '^2', '^3']) } },
		])
		const before = checkTevmRangeConsistency(entries)
		const chosen = pick([1, 2, 3, 4, 5, 6, 7, 8, 9])
		entries[chosen][1].dependencies.tevm = first
		assert.deepEqual(
			checkTevmRangeConsistency(entries),
			before.filter((error) => !error.startsWith(`apps/app${chosen}/`)),
		)
	}
})

it('property: README run and shorthand spellings agree for generated script names', () => {
	const pick = draw(18)
	for (let i = 0; i < trialCount; i++) {
		const name = `task${pick([':', '-', '_'])}${i}`
		const commands = [`pnpm ${name}`, `pnpm run ${name}`, `pnpm\t run\n${name}`]
		for (const command of commands) {
			const invocation = command.replace(/\s+/g, ' ')
			assert.deepEqual(validateReadmeCommands('a', command, { [name]: 'tool' }), [])
			assert.deepEqual(validateReadmeCommands('a', command, {}), [
				`apps/a/README.md: documents "${invocation}", which is missing from package.json scripts`,
			])
		}
	}
})

it('property: repeated documented commands preserve the order and multiplicity of missing declarations', () => {
	const pick = draw(19)
	for (let i = 0; i < trialCount; i++) {
		const list = Array.from({ length: (i % 17) + 1 }, () => pick([...tasks, 'missing-a', 'missing-b']))
		const text = list.map((name) => `pnpm ${name}`).join(' && ')
		const expected = list
			.filter((name) => !tasks.includes(name))
			.map((name) => `apps/a/README.md: documents "pnpm ${name}", which is missing from package.json scripts`)
		assert.deepEqual(validateReadmeCommands('a', text, base.scripts), expected)
	}
})
