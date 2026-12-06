// Each child measures one first call and a warmed batch against the same corpus.
// Module loading, fixture I/O and parity assertions are outside the timed region.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { fileURLToPath } from 'node:url'
import { validateExampleManifest } from './verify-examples.mjs'

const batchSize = 32
const sampleCount = 101

function measureCorpus() {
	const apps = new URL('../apps/', import.meta.url)
	const fixtures = []
	for (const entry of readdirSync(apps, { withFileTypes: true }).filter((entry) => entry.isDirectory())) {
		const dir = entry.name
		const pkg = JSON.parse(readFileSync(new URL(`${dir}/package.json`, apps), 'utf8'))
		const missing = structuredClone(pkg)
		delete missing.scripts['test:e2e']
		fixtures.push(
			{ dir, pkg, errors: [] },
			{ dir, pkg: missing, errors: [`apps/${dir}/package.json: missing required script "test:e2e"`] },
		)
	}
	assert.ok(fixtures.length > 0)
	const knownNames = new Set(fixtures.map(({ pkg }) => pkg.name))
	function sample(iterations) {
		const observations = []
		const start = performance.now()
		for (let i = 0; i < iterations; i++) {
			for (const { dir, pkg } of fixtures) observations.push(validateExampleManifest(dir, pkg, knownNames))
		}
		const elapsed = performance.now() - start
		for (const [i, actual] of observations.entries()) {
			assert.deepEqual(actual, fixtures[i % fixtures.length].errors)
		}
		return elapsed * 1000 / iterations
	}

	const cold = sample(1)
	sample(batchSize)
	const warm = sample(batchSize)
	return { cold, warm, manifestsPerCorpus: fixtures.length }
}

if (process.argv[2] === '--sample') {
	console.log(JSON.stringify(measureCorpus()))
} else {
	const samples = []
	for (let i = 0; i < sampleCount; i++) {
		samples.push(JSON.parse(execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--sample'], { encoding: 'utf8' })))
	}
	for (const mode of ['cold', 'warm']) {
		const sorted = samples.map((sample) => sample[mode]).sort((a, b) => a - b)
		const percentile = (fraction) => sorted[Math.ceil(fraction * sorted.length) - 1]
		console.log(JSON.stringify({
			workload: 'validateExampleManifest', mode, node: process.version, samples: sorted.length,
			manifestsPerCorpus: samples[0].manifestsPerCorpus, unit: 'microseconds/corpus',
			median: percentile(0.5), p95: percentile(0.95), p99: percentile(0.99),
			iqr: percentile(0.75) - percentile(0.25), parityMismatches: 0,
		}))
	}
}
