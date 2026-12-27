import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { checkTevmRangeConsistency, validateExampleManifest } from '../../scripts/verify-examples.mjs'

const commands = ['build', 'dev', 'test', 'test:e2e', 'typecheck']
const fixture = JSON.parse(readFileSync(new URL('../../apps/bun/package.json', import.meta.url), 'utf8'))
const oracle = fileURLToPath(new URL('.lake/build/bin/manifestOracle', import.meta.url))
const rows = execFileSync(oracle, { encoding: 'utf8' }).replace(/\n$/, '').split('\n')
assert.equal(rows.length, 2 ** commands.length)
for (const [mask, row] of rows.entries()) {
	for (const invalid of [undefined, null, false, '', ' \t']) {
		const pkg = structuredClone(fixture)
		for (const [i, command] of commands.entries()) {
			if ((mask & (1 << i)) === 0) {
				if (invalid === undefined) delete pkg.scripts[command]
				else pkg.scripts[command] = invalid
			}
		}
		const expected = row ? row.split(',').map((name) => `apps/bun/package.json: missing required script "${name}"`) : []
		assert.deepEqual(validateExampleManifest('bun', pkg), expected)
	}
}
console.log(`${rows.length * 5} Lean/JavaScript manifest vectors passed`)

// Exhaustively vary absent, invalid, and two normalized ranges, with a
// different dependency section at every position. Repeated conflicts must
// continue to cite the first valid declaration, including across apps.
const sections = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']
const ranges = [undefined, 'latest', ' ^1 ', '^2']
const rangeRows = execFileSync(oracle, ['ranges'], { encoding: 'utf8' }).replace(/\n$/, '').split('\n')
assert.equal(rangeRows.length, ranges.length ** sections.length)
for (const [mask, row] of rangeRows.entries()) {
	const values = sections.map((_, i) => ranges[Math.floor(mask / ranges.length ** i) % ranges.length])
	const first = values.findIndex((value) => value?.includes('^'))
	const manifests = sections.map((section, i) => [
		`app${i}`,
		values[i] === undefined ? {} : { [section]: { tevm: values[i] } },
	])
	const expected = row
		? row
				.split(',')
				.map(Number)
				.map(
					(i) =>
						`apps/app${i}/package.json: ${sections[i]}.tevm uses ${values[i].trim()}, expected ${values[first].trim()} from apps/app${first}/${sections[first]}`,
				)
		: []
	assert.deepEqual(checkTevmRangeConsistency(manifests), expected, `range mask ${mask}`)
}
console.log(`${rangeRows.length} Lean/JavaScript dependency range vectors passed`)
