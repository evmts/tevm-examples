import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { vitePluginTevm } from '@tevm/vite-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { nodePolyfills } from 'vite-plugin-node-polyfills'
import vitePluginWasm from 'vite-plugin-wasm'

// soljson exposes Module only to CommonJS in Node. Export the same bundled
// WebAssembly compiler to browser workers without the Node-only remote loader.
const browserSolc = () => ({
	name: 'browser-solc',
	resolveId(id: string) {
		if (id === 'virtual:soljson') return '\0virtual:soljson'
	},
	load(id: string) {
		if (id !== '\0virtual:soljson') return
		const path = createRequire(import.meta.url).resolve('solc/soljson.js')
		return `const process = undefined;\n${readFileSync(path, 'utf8')}\nexport default Module;`
	},
})

export default defineConfig({
	define: {
		global: 'globalThis',
	},
	build: {
		target: 'esnext',
		rollupOptions: {
			external: ['@safe-globalThis/safe-apps-provider', '@safe-globalThis/safe-apps-sdk'],
		},
	},
	worker: { plugins: () => [browserSolc()] },
	plugins: [
		browserSolc(),
		nodePolyfills({
			globals: {
				process: true,
				Buffer: true,
				global: true,
			},
		}),
		react(),
		vitePluginTevm({}) as any,
		vitePluginWasm(),
	],
})
