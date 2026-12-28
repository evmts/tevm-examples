import { expect, test } from 'bun:test'
import { createMemoryClient, PREFUNDED_ACCOUNTS } from 'tevm'
import { ERC20 } from 'tevm/contract'
import { encodeFunctionData } from 'viem'
import { DeployableExampleContract } from './e2e/DeployableExampleContract.s.sol'
import { readContract } from './readContract'

test('uses the ERC20 ABI exported by the published tevm package', () => {
	expect(ERC20.abi.some((item) => item.type === 'function' && item.name === 'balanceOf')).toBe(true)
})

test('reads the minted balance from in-memory contract storage', async () => {
	const memory = createMemoryClient()
	const account = PREFUNDED_ACCOUNTS[0].address
	const deployment = await memory.tevmDeploy({
		...DeployableExampleContract.deploy(),
		from: account,
		addToBlockchain: true,
	})
	expect(deployment.errors).toBeUndefined()
	const address = deployment.createdAddress as `0x${string}`
	const options = { client: memory, address, account }
	expect(await readContract(options)).toBe(BigInt(0))
	const mint = await memory.tevmCall({
		to: address,
		from: account,
		data: encodeFunctionData(DeployableExampleContract.write.mint()),
		addToBlockchain: true,
	})
	expect(mint.errors).toBeUndefined()
	expect(await readContract(options)).toBe(BigInt(1))
})

test('reads an exact balance above the safe integer range from offline contract bytecode', async () => {
	const memory = createMemoryClient()
	const holderHex = '11'.repeat(20)
	const account = `0x${holderHex}` as const
	const address = `0x${'22'.repeat(20)}` as const
	const amount = BigInt(Number.MAX_SAFE_INTEGER) + BigInt(2)
	const amountHex = amount.toString(16).padStart(14, '0')
	// Returns `amount` when the balanceOf argument is the holder, and zero for any other account:
	// mstore(0, mul(amount, eq(holder, calldataload(4)))) return(0, 32)
	const deployedBytecode = `0x60043573${holderHex}1466${amountHex}0260005260206000f3` as const
	const fixture = await memory.tevmSetAccount({ address, deployedBytecode })
	expect(fixture.errors).toBeUndefined()
	expect(await readContract({ client: memory, address, account })).toBe(amount)
	expect(await readContract({ client: memory, address, account: address })).toBe(BigInt(0))
})

if (process.env.RPC_URL) {
	test('reads the configured fork', async () => {
		expect(await readContract()).toBe(BigInt(1))
	})
}

test('prints a large balance as a lossless decimal JSON string when run directly', () => {
	const { exitCode, stdout, stderr } = Bun.spawnSync({
		cmd: [process.execPath, '--preload', './e2e/mockBalance.ts', './readContract.ts'],
		cwd: import.meta.dir,
	})
	expect(exitCode).toBe(0)
	expect(stderr.toString()).toBe('')
	expect(JSON.parse(stdout.toString())).toBe('9007199254740993')
}, 20_000) // Allow the child process to load the full client on a cold start.

const zero = '0x0000000000000000000000000000000000000000'
type Options = Parameters<typeof readContract>[0]

function reader(answer: (request: Record<string, unknown>) => Promise<bigint>) {
	return { readContract: answer } as unknown as NonNullable<Options>['client']
}

test('an injected reader receives the default balance query without using the fork', async () => {
	const client = reader(async (request) => {
		expect(request).toEqual({ address: zero, args: [zero], functionName: 'balanceOf', abi: ERC20.abi })
		return BigInt(0)
	})
	expect(await readContract({ client })).toBe(BigInt(0))
})

test('a custom ABI is passed to the reader without replacing it with the built-in ABI', async () => {
	const abi = [...ERC20.abi] as typeof ERC20.abi
	const client = reader(async (request) => {
		expect(request.abi).toBe(abi)
		return BigInt(1)
	})
	await readContract({ client, abi })
})

test('the exact upstream rejection reaches the caller', async () => {
	const failure = new Error('no contract deployed')
	const client = reader(async () => {
		throw failure
	})
	await expect(readContract({ client })).rejects.toBe(failure)
})

test('a synchronous transport exception becomes a rejected read', async () => {
	const client = reader(() => {
		throw new Error('transport offline')
	})
	await expect(readContract({ client })).rejects.toThrow('transport offline')
})

test('a second read observes a changed balance from the same client', async () => {
	let amount = BigInt(1)
	const client = reader(async () => amount)
	expect(await readContract({ client })).toBe(amount)
	amount = BigInt('9007199254740993')
	expect(await readContract({ client })).toBe(amount)
})

test('generated account and contract pairs keep distinct roles in concurrent balance reads', async () => {
	const queries = Array.from({ length: 32 }, (_, i) => ({
		account: `0x${(i + 1).toString(16).padStart(40, '0')}` as const,
		address: `0x${(100 + i).toString(16).padStart(40, '0')}` as const,
	}))
	const client = reader(async ({ address, args }) => {
		return BigInt(String(address)) * BigInt(100) + BigInt(String((args as string[])[0]))
	})
	expect(await Promise.all(queries.map((query) => readContract({ client, ...query })))).toEqual(
		queries.map((_, i) => BigInt((100 + i) * 100 + i + 1)),
	)
})

test('balances at every uint256 bit boundary round-trip without number coercion', async () => {
	for (let bit = 0; bit <= 256; bit++) {
		const amount = (BigInt(1) << BigInt(bit)) - BigInt(1)
		expect(await readContract({ client: reader(async () => amount) })).toBe(amount)
	}
})
