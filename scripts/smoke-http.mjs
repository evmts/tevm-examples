#!/usr/bin/env node
// End-to-end smoke test for a built web example.
//
// Usage (from an app directory):
//   node ../../scripts/smoke-http.mjs --marker "<text>" [--marker ...] -- <server command with {port}>
//
// Starts the production server on a free port, waits for `/` to return 200,
// asserts every marker appears in the HTML, then fetches every same-origin
// script, module import, and stylesheet the page references and asserts each returns 200.
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'

const separator = process.argv.indexOf('--')
if (separator === -1 || separator === process.argv.length - 1) {
	console.error('usage: smoke-http.mjs --marker <text> -- <command with {port}>')
	process.exit(2)
}
const flags = process.argv.slice(2, separator)
const markers = []
for (let i = 0; i < flags.length; i++) {
	if (flags[i] === '--marker') markers.push(flags[++i])
}
const timeoutMs = Number(process.env.SMOKE_TIMEOUT_MS ?? 90_000)

const freePort = () =>
	new Promise((resolve, reject) => {
		const server = createServer()
		server.once('error', reject)
		server.listen(0, '127.0.0.1', () => {
			const { port } = server.address()
			server.close(() => resolve(port))
		})
	})

const port = await freePort()
const [command, ...args] = process.argv.slice(separator + 1).map((arg) => arg.replaceAll('{port}', String(port)))
const origin = `http://127.0.0.1:${port}`

let output = ''
const child = spawn(command, args, { detached: true, env: { ...process.env, PORT: String(port) } })
child.stdout.on('data', (chunk) => (output += chunk))
child.stderr.on('data', (chunk) => (output += chunk))
let exited = false
child.on('exit', () => (exited = true))

const stop = () => {
	if (exited || !child.pid) return
	exited = true
	try {
		process.kill(-child.pid, 'SIGTERM')
	} catch {}
}

// Also clean up on unexpected errors such as an interrupted asset download.
process.once('exit', stop)

const fail = (message) => {
	console.error(`smoke: FAIL ${message}\n--- server output ---\n${output}`)
	process.exit(1)
}

// One deadline covers startup, retries and stalled requests, including body reads.
let waitingFor = `${origin}/`
setTimeout(() => fail(`timed out after ${timeoutMs}ms waiting for ${waitingFor}`), timeoutMs)

const waitForPage = async () => {
	for (;;) {
		if (exited) fail(`server exited before serving ${origin}/`)
		try {
			const response = await fetch(`${origin}/`)
			if (response.status === 200) return await response.text()
		} catch {}
		await new Promise((resolve) => setTimeout(resolve, 250))
	}
}

const html = await waitForPage()
waitingFor = 'page assets'
for (const marker of markers) {
	if (!html.includes(marker)) fail(`page is missing marker ${JSON.stringify(marker)}`)
}

const assets = new Set()
for (const [, url] of html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)) assets.add(url)
// SvelteKit boots from an inline script that dynamically imports its entries.
for (const [, url] of html.matchAll(/\bimport\("([^"]+\.js)"\)/g)) assets.add(url)
for (const [tag, url] of html.matchAll(/<link[^>]*\shref="([^"]+)"[^>]*>/g)) {
	if (/rel="(stylesheet|modulepreload)"/.test(tag)) assets.add(url)
}
const sameOrigin = [...assets].map((url) => new URL(url.replaceAll('&amp;', '&'), `${origin}/`)).filter((url) => url.origin === origin)
if (sameOrigin.length === 0) fail('page references no same-origin scripts or stylesheets')
for (const url of sameOrigin) {
	const response = await fetch(url)
	if (response.status !== 200) fail(`${url.pathname} returned ${response.status}`)
	await response.arrayBuffer()
}

stop()
console.log(`smoke: OK ${origin}/ (${markers.length} markers, ${sameOrigin.length} assets)`)
process.exit(0)
