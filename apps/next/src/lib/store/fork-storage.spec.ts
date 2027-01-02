import { describe, expect, it } from 'vitest'
import { prepareForkStorage } from './fork-storage'

type Value = string | null
type Client = 'original' | 'candidate'
type Update = { client: Client; value: Value }

const key = 'TEVM_CLIENT_1'

function backingStore(initial: Value) {
	const records = new Map<string, string>()
	if (initial !== null) records.set(key, initial)
	const writes: Value[] = []
	return {
		writes,
		getItem: (name: string) => records.get(name) ?? null,
		setItem(name: string, value: string) {
			records.set(name, value)
			writes.push(value)
		},
		removeItem(name: string) {
			records.delete(name)
			writes.push(null)
		},
	}
}

function* histories(length: number): Generator<Update[]> {
	if (length === 0) {
		yield []
		return
	}
	for (const prefix of histories(length - 1)) {
		for (const client of ['original', 'candidate'] as const) {
			for (const value of [null, '', `${client}-${prefix.length}`]) yield [...prefix, { client, value }]
		}
	}
}

function values(updates: Update[], client: Client) {
	return updates.filter((update) => update.client === client).map((update) => update.value)
}

function checkHandoff(initial: Value, fresh: boolean, before: Update[], after: Update[]) {
	const disk = backingStore(initial)
	const original = prepareForkStorage(disk, 1, false)
	let current = original
	original.activate(() => current === original)
	const candidate = prepareForkStorage(disk, 1, fresh)
	const clients = { original, candidate }

	function apply({ client, value }: Update) {
		const { storage } = clients[client]
		if (value === null) storage.removeItem()
		else storage.setItem(key, value)
	}

	// Project the history by owner. A fresh fork starts with an implicit deletion.
	// A clean reuse has nothing to publish, even if the original wrote since preparation.
	const live = values(before, 'original')
	const pending = [...(fresh ? [null] : []), ...values(before, 'candidate')]
	const published = [...live, ...pending.slice(-1)]
	const final = [...published, ...values(after, 'candidate')]

	before.forEach(apply)
	const waiting = {
		original: original.storage.getItem(),
		candidate: candidate.storage.getItem(),
		writes: disk.writes.length,
	}
	// As in setProvider, ownership changes only after activation succeeds.
	candidate.activate(() => current === candidate)
	current = candidate
	const ready = { candidate: candidate.storage.getItem(), writes: disk.writes.length }
	after.forEach(apply)

	const persisted = [initial, ...final].at(-1)
	expect(
		{ waiting, ready, writes: disk.writes, saved: disk.getItem(key), current: candidate.storage.getItem() },
		JSON.stringify({ initial, fresh, before, after }),
	).toEqual({
		waiting: { original: [initial, ...live].at(-1), candidate: [initial, ...pending].at(-1), writes: live.length },
		ready: { candidate: [initial, ...published].at(-1), writes: published.length },
		writes: final,
		saved: persisted,
		current: persisted,
	})
}

describe('fork storage handoff', () => {
	it.each([false, true])('isolates pending and retired writes (fresh = %s)', (fresh) => {
		// 3 initial states × 6^4 update histories × 5 activation positions per mode.
		let checked = 0
		for (const initial of [null, '', 'saved']) {
			for (const updates of histories(4)) {
				for (let split = 0; split <= updates.length; split++) {
					checkHandoff(initial, fresh, updates.slice(0, split), updates.slice(split))
					checked++
				}
			}
		}
		expect(checked).toBe(19_440)
	})

	it('keeps two chains independent when they finish preparing in reverse order', () => {
		const disk = backingStore('mainnet')
		disk.setItem('TEVM_CLIENT_10', 'optimism')
		const mainnet = prepareForkStorage(disk, 1, true)
		const optimism = prepareForkStorage(disk, 10, false)
		expect(mainnet.key).toBe(key)
		expect(optimism.key).toBe('TEVM_CLIENT_10')
		expect(optimism.storage.getItem()).toBe('optimism')

		mainnet.storage.setItem(mainnet.key, 'new mainnet')
		optimism.activate(() => true)
		optimism.storage.setItem(optimism.key, 'new optimism')
		expect(disk.getItem(key)).toBe('mainnet')
		mainnet.activate(() => true)
		expect(optimism.storage.getItem()).toBe('new optimism')
		optimism.storage.removeItem()
		expect(disk.getItem(optimism.key)).toBeNull()
		expect(mainnet.storage.getItem()).toBe('new mainnet')
	})

	it('keeps the original live when clearing a fresh fork fails, then allows a replacement', () => {
		const disk = backingStore('saved')
		const original = prepareForkStorage(disk, 1, false)
		let current = original
		original.activate(() => current === original)
		const failed = prepareForkStorage(
			{
				...disk,
				removeItem() {
					throw new Error('storage unavailable')
				},
			},
			1,
			true,
		)
		expect(() => failed.activate(() => current === failed)).toThrow('storage unavailable')
		expect(original.storage.getItem()).toBe('saved')
		original.storage.setItem(key, 'still live')
		const replacement = prepareForkStorage(disk, 1, false)
		expect(replacement.storage.getItem()).toBe('still live')
		replacement.activate(() => current === replacement)
		current = replacement
		failed.storage.setItem(key, 'abandoned')
		original.storage.removeItem()
		expect(failed.storage.getItem()).toBe('abandoned')
		expect(original.storage.getItem()).toBeNull()
		expect(replacement.storage.getItem()).toBe('still live')
		expect(disk.writes).toEqual(['still live'])
	})
})
