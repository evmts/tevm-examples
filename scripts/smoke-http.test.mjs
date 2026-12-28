import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const harness = fileURLToPath(new URL('./smoke-http.mjs', import.meta.url))

function runSmoke(stall = '') {
	// Exit independently if a broken harness leaves this server running.
	const fixture = `
		setTimeout(() => process.exit(), 5000)
		require('node:http').createServer((request, response) => {
			console.log('serving ' + request.url)
			${stall}
			response.end(request.url === '/' ? '<p>ready</p><script src="/app.js"></script>' : 'void 0')
		}).listen(Number(process.env.PORT), '127.0.0.1')
	`
	return spawnSync(process.execPath, [harness, '--marker', 'ready', '--', process.execPath, '-e', fixture], {
		encoding: 'utf8',
		env: { SMOKE_TIMEOUT_MS: '1500' },
		timeout: 4000,
	})
}

test('a complete page and asset pass the smoke check', () => {
	const result = runSmoke()
	assert.equal(result.status, 0, result.stderr)
	assert.match(result.stdout, /smoke: OK .*1 markers, 1 assets/)
})

for (const [name, path, message] of [
	['page', '/', /timed out after 1500ms waiting for http:/],
	['asset', '/app.js', /timed out after 1500ms waiting for page assets/],
]) {
	for (const [phase, action] of [
		['headers', ''],
		['body', "response.write('partial')"],
	]) {
		test(`stalled ${name} ${phase} fail at the smoke deadline`, () => {
			const result = runSmoke(`if (request.url === '${path}') { ${action}; return }`)
			assert.equal(result.status, 1, result.stderr)
			assert.match(result.stderr, message)
			assert.ok(result.stderr.includes(`serving ${path}\n`), result.stderr)
		})
	}
}
