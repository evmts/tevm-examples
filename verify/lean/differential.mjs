import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { validateExampleManifest } from '../../scripts/verify-examples.mjs'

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
