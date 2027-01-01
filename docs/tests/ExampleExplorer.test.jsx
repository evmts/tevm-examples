// @vitest-environment happy-dom

import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, test, vi } from 'vitest'
import { ExampleExplorer } from '../src/components/ExampleExplorer'

// Public stack names don't always match the guide and scaffold directory names.
const apps = {
	Bun: 'bun',
	esbuild: 'esbuild',
	Vite: 'vite',
	'Next.js': 'next',
	Svelte: 'svelte-ethers',
}
const filters = ['All', ...Object.keys(apps)]

function visible(stack) {
	return stack === 'All' ? Object.keys(apps) : [stack]
}

function command(slug) {
	return `pnpm dlx degit evmts/tevm-examples/apps/${slug} my-app`
}

let host

beforeEach(() => {
	vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
	host = document.createElement('div')
	const root = createRoot(host)
	act(() => root.render(<ExampleExplorer />))
	return () => {
		act(() => root.unmount())
		vi.restoreAllMocks()
		vi.useRealTimers()
		vi.unstubAllGlobals()
	}
})

function filterButtons() {
	return Array.from(host.querySelectorAll('[role="group"] button'))
}

function select(stack) {
	const button = filterButtons().find((item) => item.textContent === stack)
	act(() => button.click())
}

function cardFor(slug) {
	const cards = Array.from(host.querySelectorAll('.ex-card'))
	const card = cards.find((item) => item.querySelector('a').textContent === `apps/${slug}`)
	expect(card, `Missing card for apps/${slug}`).toBeDefined()
	return card
}

async function copy(slug) {
	await act(async () => {
		cardFor(slug).querySelector('button').click()
	})
}

function expectStatus(slug, status) {
	const button = cardFor(slug).querySelector('button')
	expect(button.textContent).toBe(status)
	expect(button.getAttribute('aria-label')).toBe(`${status} scaffold command for apps/${slug}`)
}

function expectSelection(stack, copied) {
	const buttons = filterButtons()
	expect(buttons.map((button) => button.textContent).sort()).toEqual([...filters].sort())
	for (const button of buttons) {
		expect(button.getAttribute('aria-pressed')).toBe(String(button.textContent === stack))
	}

	expect(host.querySelectorAll('.ex-card')).toHaveLength(visible(stack).length)
	for (const name of visible(stack)) {
		const slug = apps[name]
		const card = cardFor(slug)
		expect(card.querySelector('a').getAttribute('href')).toBe(`/guides/${slug}`)
		expect(card.querySelector('.ex-card-stack').textContent).toBe(name)
		expect(card.querySelector('code').textContent).toBe(command(slug))
		expectStatus(slug, name === copied ? 'Copied' : 'Copy')
	}
}

test('opens with every example visible and linked to an existing guide', () => {
	expectSelection('All')
	const guides = readdirSync(join(import.meta.dirname, '../src/pages/guides'))
	for (const slug of Object.values(apps)) {
		expect(guides).toContain(`${slug}.mdx`)
	}
})

// Each ordered filter pair with no copy (36) or one copy of any visible card (60).
const transitions = filters.flatMap((from) =>
	[null, ...visible(from)].flatMap((copied) => filters.map((to) => ({ from, copied, to }))),
)

test.each(transitions)('$from → $to (copied stack = $copied)', async ({ from, copied, to }) => {
	const original = 'unrelated clipboard text'
	await navigator.clipboard.writeText(original)
	select(from)
	if (copied) await copy(apps[copied])
	const clipboard = copied ? command(apps[copied]) : original
	expect(await navigator.clipboard.readText()).toBe(clipboard)
	expectSelection(from, copied)
	select(to)
	expectSelection(to, copied)

	// A card which remained mounted keeps its feedback. A returning card starts fresh.
	select('All')
	expectSelection('All', visible(to).includes(copied) ? copied : null)
	expect(await navigator.clipboard.readText()).toBe(clipboard)
})

function advance(ms) {
	act(() => {
		vi.advanceTimersByTime(ms)
	})
}

test('each card starts its own feedback timer when its write completes', async () => {
	const pending = Promise.withResolvers()
	vi.spyOn(navigator.clipboard, 'writeText').mockReturnValueOnce(pending.promise)
	await copy('bun')
	await copy('vite')
	advance(1000)
	expectStatus('bun', 'Copy')
	expectStatus('vite', 'Copied')

	await act(async () => {
		pending.resolve()
	})
	expectStatus('bun', 'Copied')
	advance(800)
	expectStatus('vite', 'Copy')
	expectStatus('bun', 'Copied')
	advance(1000)
	expectStatus('bun', 'Copy')
})

test('a failed write cancels the old reset and a successful retry gets a full 1800 ms', async () => {
	const write = vi.spyOn(navigator.clipboard, 'writeText')
	await copy('svelte-ethers')
	expectStatus('svelte-ethers', 'Copied')
	advance(900)
	write.mockRejectedValueOnce(new DOMException('Permission denied', 'NotAllowedError'))
	await copy('svelte-ethers')
	expectStatus('svelte-ethers', 'Retry')
	advance(900)
	expectStatus('svelte-ethers', 'Retry')
	await copy('svelte-ethers')
	expect(write.mock.calls).toEqual(Array.from({ length: 3 }, () => [command('svelte-ethers')]))
	advance(1799)
	expectStatus('svelte-ethers', 'Copied')
	advance(1)
	expectStatus('svelte-ethers', 'Copy')
})
