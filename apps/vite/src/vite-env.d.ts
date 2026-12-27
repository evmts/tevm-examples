/// <reference types="vite/client" />

declare module 'virtual:soljson' {
	const soljson: typeof import('solc/soljson.js')
	export default soljson
}
