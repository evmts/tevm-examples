// JSON.stringify accepts either a property list or a callback. When the caller
// supplies a list, let JSON handle key order, deduplication and array traversal.
// Convert bigints lazily so even getters on omitted properties stay untouched.
const withDecimalBigints = (root: unknown) => {
	const views = new WeakMap<object, object>()
	const view = (value: unknown): unknown => {
		if (typeof value === 'bigint') return value.toString()
		if (!value || typeof value !== 'object') return value
		if (value instanceof Number || value instanceof String || value instanceof Boolean) return value
		const existing = views.get(value)
		if (existing) return existing

		// A separate target also works for frozen receipts. Reusing a view keeps
		// circular references visible to the native serializer.
		const result = new Proxy(Array.isArray(value) ? [] : {}, {
			get(_, key) {
				const item = Reflect.get(value, key)
				if (key === 'toJSON' && typeof item === 'function') {
					return (name: string) => view(item.call(value, name))
				}
				return view(item)
			},
		})
		views.set(value, result)
		return result
	}
	return view(root)
}

export const stringify: typeof JSON.stringify = (value, replacer, space) => {
	if (Array.isArray(replacer)) return JSON.stringify(withDecimalBigints(value), replacer, space)
	return JSON.stringify(
		value,
		(key, value_) => {
			const value = typeof value_ === 'bigint' ? value_.toString() : value_
			return typeof replacer === 'function' ? replacer(key, value) : value
		},
		space,
	)
}
