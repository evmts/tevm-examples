<script>
import { Contract } from '@tevm/ethers'
import { onMount } from 'svelte'
import { writable } from 'svelte/store'
import { addresses } from '../addresses'
import { EthersMintExample } from '../contracts/EthersMintExample.sol'
import { resolveRpcUrl, withProvider } from '../lib/rpc.js'

// Create stores for all reactive variables
const totalSupply = writable('')
const ownerOf = writable('')
const balanceOf = writable('')

const tokenId = BigInt(1)

const rpcUrl = resolveRpcUrl(import.meta.env.VITE_RPC_URL)

let loading = true
let failed = false
let cancelRead = () => {}

async function refresh() {
	loading = true
	failed = false
	try {
		const attempt = withProvider(rpcUrl, async (provider) => {
			const ethersContract = new Contract(addresses[1], EthersMintExample.abi, provider)
			const supply = await ethersContract.totalSupply()
			const owner = await ethersContract.ownerOf(tokenId)
			const balance = await ethersContract.balanceOf(owner)
			return { supply, owner, balance }
		})
		cancelRead = attempt.destroy
		const { supply, owner, balance } = await attempt.result
		totalSupply.set(supply.toString())
		ownerOf.set(owner.toString())
		balanceOf.set(balance.toString())
	} catch {
		failed = true
	} finally {
		loading = false
	}
}

onMount(() => {
	void refresh()
	return () => cancelRead()
})
</script>

<svelte:head><title>Tevm · SvelteKit contract reader</title></svelte:head>

<main>
	<p class="eyebrow">Tevm / SvelteKit + ethers</p>
	<h1>Token #{tokenId.toString()}</h1>
	<p>Read the mint contract on Ethereum mainnet.</p>
	<code>{addresses[1]}</code>
	<dl>
		<dt>totalSupply():</dt><dd>{$totalSupply || '—'}</dd>
		<dt>ownerOf(1):</dt><dd>{$ownerOf || '—'}</dd>
		<dt>balanceOf(owner):</dt><dd>{$balanceOf || '—'}</dd>
	</dl>
	<div role="status">
		{#if loading}
			Reading contract…
		{:else if failed}
			Could not read the contract. Check your RPC connection and try again.
		{:else}
			All three reads completed.
		{/if}
	</div>
	<button type="button" disabled={loading} on:click={refresh}>{failed ? 'Retry' : 'Refresh'}</button>
</main>

<style>
	:global(html) {
		color-scheme: light dark;
		background: light-dark(#f4f7fb, #0c131e);
		color: light-dark(#182a3c, #e3eaf4);
		font: 1rem/1.5 system-ui, sans-serif;
	}
	main {
		--accent: light-dark(#095ca9, #8ac4ff);
		--paper: light-dark(white, #151f2d);
		max-width: 38rem;
		margin: clamp(2rem, 10vh, 7rem) auto;
		padding-inline: 1rem;
		overflow-wrap: anywhere;
	}
	h1 { font-size: clamp(2rem, 6vw, 3.25rem); letter-spacing: -0.04em; margin: 0; }
	.eyebrow, dt { color: var(--accent); font-weight: 650; }
	code, dl, .eyebrow { font-family: ui-monospace, monospace; }
	dl {
		border-radius: 1rem;
		border: 1px solid light-dark(#d0dcea, #34465b);
		padding: clamp(1rem, 5vw, 2rem);
		background: var(--paper);
		margin-block: 1.75rem;
	}
	dd { margin: 0.25rem 0 0; }
	dd + dt { margin-top: 1.25rem; }
	button {
		font: inherit;
		font-weight: 600;
		padding: 0.7rem 1.5rem;
		background: var(--accent);
		color: var(--paper);
		cursor: pointer;
		border-radius: 0.65rem;
		border: 0;
		margin-block-start: 1rem;
	}
	button:disabled { opacity: 0.65; cursor: wait; }
	button:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
</style>
