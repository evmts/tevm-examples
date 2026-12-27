// End-to-end test for the bun example. Runs under `bun test` so the
// `bunfig.toml` preload compiles Solidity imports through `@tevm/bun-plugin`.
// It needs no RPC: the contract is deployed into an in-memory Tevm EVM.
import { expect, test } from 'bun:test'
import { createMemoryClient, PREFUNDED_ACCOUNTS } from 'tevm'
import { encodeFunctionData, parseAbi } from 'viem'
import { DeployableExampleContract as ExampleContract } from './DeployableExampleContract.s.sol'

test('compiles ExampleContract.sol, deploys it, and mints a token in memory', async () => {
	const client = createMemoryClient()
	const from = PREFUNDED_ACCOUNTS[0].address

	const deployment = await client.tevmDeploy({ ...ExampleContract.deploy(), from, addToBlockchain: true })
	expect(deployment.errors).toBeUndefined()
	const contract = ExampleContract.withAddress(deployment.createdAddress as `0x${string}`)

	// tevmCall rather than tevmContract: published @tevm/actions <=1.0.0-next.149
	// validates `abi` with an abitype/zod (zod 3) schema inside a zod 4 object
	// and throws "Invalid element at key \"abi\"". Fixed in evmts/tevm source.
	const mint = await client.tevmCall({
		to: contract.address,
		from,
		data: encodeFunctionData(contract.write.mint()),
		addToBlockchain: true,
	})
	expect(mint.errors).toBeUndefined()

	expect(await client.readContract(contract.read.totalSupply())).toBe(BigInt(1))
	expect(await client.readContract(contract.read.ownerOf(BigInt(0)))).toBe(from)
	expect(await client.readContract(contract.read.balanceOf(from))).toBe(BigInt(1))
})

const mintAbi = parseAbi(['function mint()', 'function mint(uint256 id)'])

async function fixture() {
	const client = createMemoryClient()
	const alice = PREFUNDED_ACCOUNTS[0].address
	const bob = PREFUNDED_ACCOUNTS[1].address
	const deployment = await client.tevmDeploy({ ...ExampleContract.deploy(), from: alice, addToBlockchain: true })
	expect(deployment.errors).toBeUndefined()
	const to = deployment.createdAddress as `0x${string}`
	const contract = ExampleContract.withAddress(to)
	async function mint(from: `0x${string}`, id?: number, commit = true) {
		const data =
			id === undefined
				? encodeFunctionData({ abi: mintAbi, functionName: 'mint' })
				: encodeFunctionData({ abi: mintAbi, functionName: 'mint', args: [BigInt(id)] })
		const result = await client.tevmCall({ from, to, data, addToBlockchain: commit })
		expect(result.errors).toBeUndefined()
	}
	return {
		alice,
		bob,
		mint,
		owner: (id: number) => client.readContract(contract.read.ownerOf(BigInt(id))),
		balance: (account: string) => client.readContract(contract.read.balanceOf(account)),
		supply: () => client.readContract(contract.read.totalSupply()),
		uri: (id: number) => client.readContract(contract.read.tokenURI(BigInt(id))),
	}
}

test('a sparse explicit mint leaves the next free sequential ID at zero', async () => {
	const f = await fixture()
	await f.mint(f.alice, 42)
	await f.mint(f.bob)
	expect(await f.owner(0)).toBe(f.bob)
	expect(await f.owner(42)).toBe(f.alice)
	expect(await f.supply()).toBe(BigInt(2))
})

test('the auto allocator skips a contiguous run of occupied IDs', async () => {
	const f = await fixture()
	await f.mint(f.alice, 1)
	await f.mint(f.alice, 0)
	await f.mint(f.bob)
	expect(await f.owner(2)).toBe(f.bob)
	expect(await f.balance(f.alice)).toBe(BigInt(2))
})

test('simulating a mint reserves neither its ID nor a balance', async () => {
	const f = await fixture()
	await f.mint(f.bob, undefined, false)
	expect(await f.supply()).toBe(BigInt(0))
	expect(await f.balance(f.bob)).toBe(BigInt(0))
	await f.mint(f.alice)
	expect(await f.owner(0)).toBe(f.alice)
})

test('the minted token URI contains readable NFT metadata and an embedded SVG', async () => {
	const f = await fixture()
	await f.mint(f.alice, 101)
	const uri = String(await f.uri(101))
	expect(uri).toStartWith('data:application/json;base64,')
	const metadata = JSON.parse(atob(uri.split(',')[1]))
	expect(metadata.name).toBe('wagmi #101')
	expect(metadata.image).toStartWith('data:image/svg+xml;base64,')
	expect(atob(metadata.image.split(',')[1])).toMatch(/^<svg .*<\/svg>$/)
})

test('a generated mix of automatic and explicit mints agrees with a first-free-ID model', async () => {
	const f = await fixture()
	const owners = new Map<number, string>()
	for (let i = 0; i < 10; i++) {
		const sender = i % 3 === 0 ? f.alice : f.bob
		const explicit = i % 2 === 0 ? i + 2 : undefined
		let id = explicit ?? 0
		while (owners.has(id)) id++
		await f.mint(sender, explicit)
		owners.set(id, sender)
		expect(await f.owner(id)).toBe(sender)
	}
	expect(await f.supply()).toBe(BigInt(owners.size))
	for (const sender of [f.alice, f.bob]) {
		expect(await f.balance(sender)).toBe(BigInt([...owners.values()].filter((owner) => owner === sender).length))
	}
}, 20000)
