type ChainStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/**
 * Prepare a client without exposing its writes until its fork is ready.
 * Each client keeps its own view so throttled writes from a retired client
 * can never replace a newer fork in this tab.
 */
export function prepareForkStorage(storage: ChainStorage, chainId: number, fresh: boolean) {
	const key = `TEVM_CLIENT_${chainId}`
	let staged = fresh ? null : storage.getItem(key)
	let dirty = fresh
	let isCurrent: (() => boolean) | undefined

	function write(value: string | null) {
		if (value === null) storage.removeItem(key)
		else storage.setItem(key, value)
	}

	function update(value: string | null) {
		if (isCurrent?.()) return write(value)
		staged = value
		dirty = true
	}

	return {
		key,
		storage: {
			getItem: () => (isCurrent?.() ? storage.getItem(key) : staged),
			setItem: (_key: string, value: string) => update(value),
			removeItem: () => update(null),
		},
		activate(current: () => boolean) {
			if (dirty) write(staged)
			staged = null
			isCurrent = current
		},
	}
}
