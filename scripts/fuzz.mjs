#!/usr/bin/env node
/**
 * Deterministic adversarial fuzz suite for evmts/tevm-examples.
 *
 * Runs 600+ randomized config, manifest, workspace-link, and README-command
 * mutation trials against scripts/verify-examples.mjs, asserting fail-closed
 * detection of policy violations, broken configs, and malformed inputs with
 * zero unhandled exceptions.
 *
 * Usage:
 *   node scripts/fuzz.mjs [--trials <n>] [--seed <u32>] [--help]
 */
import { dirname, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { fileURLToPath } from 'node:url'
import {
	checkTevmRangeConsistency,
	parseJsonc,
	validateExampleConfig,
	validateExampleManifest,
	validateReadmeCommands,
	verifyAllExamples,
} from './verify-examples.mjs'

if (process.argv.includes('--help') || process.argv.includes('-h')) {
	console.log(`fuzz — Adversarial example-app manifest, workspace-link, README & config fuzzer

Usage:
  node scripts/fuzz.mjs [options]

Options:
  --trials <n>   Number of randomized fuzz trials (default: 600)
  --seed <u32>   Deterministic PRNG seed (default: 0x7e4e0001)
  -h, --help     Show this help message`)
	process.exit(0)
}

function readIntFlag(name, fallback) {
	const idx = process.argv.indexOf(name)
	if (idx === -1) return fallback
	const parsed = Number(process.argv[idx + 1])
	if (!Number.isInteger(parsed) || parsed < 1) {
		throw new Error(`Invalid ${name} value: ${String(process.argv[idx + 1])}`)
	}
	return parsed
}

const TRIALS = readIntFlag('--trials', 600)
const SEED = readIntFlag('--seed', 0x7e4e0001)
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function createSeededRng(seed) {
	let state = seed >>> 0
	return () => {
		state = (state + 0x6d2b79f5) >>> 0
		let t = Math.imul(state ^ (state >>> 15), 1 | state)
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296
	}
}

function assert(cond, msg) {
	if (!cond) throw new Error(`FUZZ INVARIANT VIOLATION: ${msg}`)
	assertions++
}

function pick(rng, arr) {
	return arr[Math.floor(rng() * arr.length)]
}

function makeValidManifest(dirName) {
	return {
		name: `@tevm/example-${dirName}`,
		version: '0.1.0',
		description: `Standalone Tevm ${dirName} integration example app`,
		license: 'MIT',
		repository: {
			type: 'git',
			url: 'git+https://github.com/evmts/tevm-examples.git',
			directory: `apps/${dirName}`,
		},
		publishConfig: { access: 'public', provenance: true },
		scripts: {
			build: 'vite build',
			dev: 'vite',
			test: 'vitest run',
			'test:e2e': 'node ../../scripts/smoke-http.mjs --marker ok -- vite preview',
			typecheck: 'tsc --noEmit',
		},
		dependencies: {
			'@tevm/contract': '^1.0.0-next.149',
			viem: '~2.37.13',
		},
	}
}

const FORBIDDEN_RANGES = ['workspace:*', 'workspace:^', 'workspace:~', 'file:../other', 'link:../../pkg']
const REQUIRED_SCRIPTS = ['build', 'dev', 'test', 'test:e2e', 'typecheck']
const BAD_CONFIGS = [
	null,
	undefined,
	42,
	'bad',
	[],
	{ compilerOptions: 'not-an-object' },
	{ compilerOptions: [] },
	{ include: 'src/**/*' },
	{ exclude: 123 },
	{ include: ['src', null] },
	{ exclude: [42] },
]
const MALFORMED_JSONC = ['{', '{"a": }', '/* unclosed comment', '{} /* unfinished', '[1/*x*/2]', '[,]', '{,}', '}{', '[1, 2,']

const rng = createSeededRng(SEED)
const started = performance.now()
let assertions = 0

// 0. Real repository must pass baseline verification cleanly
const repoReport = verifyAllExamples(ROOT)
assert(repoReport.ok && repoReport.appCount >= 5, `live repo failed verifyAllExamples: ${repoReport.errors.join('; ')}`)

for (let t = 0; t < TRIALS; t++) {
	const dirName = `app-${t % 17}`
	const base = makeValidManifest(dirName)
	const known = new Set(['@tevm/example-bun', '@tevm/example-vite'])

	// 1. Valid synthetic manifest MUST pass with 0 errors
	assert(validateExampleManifest(dirName, base, known).length === 0, `trial ${t}: valid manifest rejected`)

	// 2. Forbidden workspace:* / file: / link: range injection MUST ALWAYS be caught
	const withWorkspace = structuredClone(base)
	const depSec = pick(rng, ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'])
	withWorkspace[depSec] = { ...(withWorkspace[depSec] ?? {}), '@tevm/jsonrpc': pick(rng, FORBIDDEN_RANGES) }
	const wsErrors = validateExampleManifest(dirName, withWorkspace, known)
	assert(wsErrors.length > 0 && wsErrors.some((e) => e.includes('forbidden')), `trial ${t}: forbidden link escaped`)

	// 3. Cross-app example dependency MUST ALWAYS be caught
	const withCrossApp = structuredClone(base)
	withCrossApp.dependencies['@tevm/example-bun'] = '^0.0.1'
	const crossErrors = validateExampleManifest(dirName, withCrossApp, known)
	assert(crossErrors.length > 0, `trial ${t}: cross-app dependency escaped`)

	// 4. Missing required script MUST ALWAYS be caught
	const missingScript = structuredClone(base)
	const dropped = pick(rng, REQUIRED_SCRIPTS)
	delete missingScript.scripts[dropped]
	const scriptErrors = validateExampleManifest(dirName, missingScript, known)
	assert(
		scriptErrors.some((e) => e.includes(`"${dropped}"`)),
		`trial ${t}: missing script ${dropped} escaped`,
	)

	// 5. Wrong repository.directory or license MUST be caught
	const badMeta = structuredClone(base)
	if (t % 2 === 0) badMeta.repository.directory = `packages/${dirName}`
	else badMeta.license = 'UNLICENSED'
	assert(validateExampleManifest(dirName, badMeta, known).length > 0, `trial ${t}: bad repo/license escaped`)

	// 6. README command validator: valid documented scripts pass; phantom scripts fail
	const validReadme = `# @tevm/example-${dirName}\n\n\`\`\`sh\npnpm install\npnpm dev\npnpm build\npnpm test\npnpm test:e2e\npnpm typecheck\n\`\`\`\n`
	assert(validateReadmeCommands(dirName, validReadme, base.scripts).length === 0, `trial ${t}: valid README rejected`)

	const phantomCmd = `ghost-script-${t}`
	const badReadme = `${validReadme}\nRun \`pnpm ${phantomCmd}\` to deploy.\n`
	const readmeErrors = validateReadmeCommands(dirName, badReadme, base.scripts)
	assert(
		readmeErrors.some((e) => e.includes(phantomCmd)),
		`trial ${t}: phantom README command escaped`,
	)

	// 7. JSONC parser & randomized config validator (comments, trailing commas, strings with //, malformed configs)
	const jsoncText = `{
		// Line comment with "quotes" and http://example.com
		"compilerOptions": {
			"strict": true, /* inline block comment */
			"baseUrl": "./src",
			"paths": { "@/*": ["./src/*"], },
		},
		"include": ["src/**/*.ts", "e2e/**/*.ts",],
	}`
	const parsedConfig = parseJsonc(jsoncText)
	assert(
		validateExampleConfig(dirName, 'tsconfig.json', parsedConfig).length === 0,
		`trial ${t}: valid JSONC config rejected`,
	)

	const badCfg = BAD_CONFIGS[t % BAD_CONFIGS.length]
	assert(validateExampleConfig(dirName, 'tsconfig.json', badCfg).length > 0, `trial ${t}: bad config escaped`)

	const brokenJsonc = MALFORMED_JSONC[t % MALFORMED_JSONC.length]
	let threw = false
	try {
		parseJsonc(brokenJsonc)
	} catch (err) {
		assert(err instanceof SyntaxError || err instanceof Error, `trial ${t}: non-Error thrown`)
		threw = true
	}
	assert(threw, `trial ${t}: malformed JSONC parsed unexpectedly: ${brokenJsonc}`)

	// 8. Completely malformed manifest shapes MUST never cause unhandled throws
	const junkManifest = pick(rng, [null, undefined, 123, 'str', [], { name: 42, scripts: null }])
	const junkErrs = validateExampleManifest(dirName, junkManifest, known)
	assert(Array.isArray(junkErrs) && junkErrs.length > 0, `trial ${t}: malformed manifest not rejected`)

	const literal = Array.from({ length: 8 }, () => pick(rng, [',]', ', }', '"', '\\', '/*', '//', '雪'])).join('')
	const decorated = `{/*comment*/"include":[${JSON.stringify(literal)}, // trailing\r],}`
	assert(parseJsonc(decorated).include[0] === literal, `trial ${t}: JSONC string changed`)

	const range = `^${t % 13}.${t % 7}.${t}-rc.1+build`
	base.dependencies['@tevm/contract'] = range
	assert(validateExampleManifest(dirName, base, known).length === 0, `trial ${t}: rejected ${range}`)
	base.dependencies['@tevm/contract'] = pick(rng, [range.slice(1), 'latest', '~1.2.3', '^x || file:../pkg', '^01.0.0'])
	assert(validateExampleManifest(dirName, base, known).length > 0, `trial ${t}: invalid caret range accepted`)

	const peer = makeValidManifest('peer')
	peer.peerDependencies = { tevm: range }
	base.optionalDependencies = { tevm: range }
	const manifests = new Map([[dirName, base], ['peer', peer]])
	assert(checkTevmRangeConsistency(manifests).length === 0, `trial ${t}: equal declarations rejected`)
	peer.peerDependencies.tevm = `^0.0.${t}`
	assert(checkTevmRangeConsistency(manifests).length === 1, `trial ${t}: version drift escaped`)
}

const elapsedMs = (performance.now() - started).toFixed(1)
console.log(
	`fuzz OK: ${TRIALS} randomized example-manifest/workspace-link/README/config trials (${assertions} assertions) passed in ${elapsedMs}ms [seed=0x${SEED.toString(16)}]`,
)
