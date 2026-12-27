import { createMemoryClient, PREFUNDED_ACCOUNTS } from 'tevm'
import { encodeFunctionData } from 'viem'
import { DeployableExampleContract } from './e2e/DeployableExampleContract.s.sol'
import { ERC20 } from 'tevm/contract'
import { expect, spyOn, test } from 'bun:test'
import { readContract } from './readContract'

test('uses the ERC20 ABI exported by the published tevm package', () => {
	expect(ERC20.abi.some((item) => item.type === 'function' && item.name === 'balanceOf')).toBe(true)
})

test('reads the minted balance from in-memory contract storage', async () => {
	const memory = createMemoryClient()
	const account = PREFUNDED_ACCOUNTS[0].address
	const deployment = await memory.tevmDeploy({ ...DeployableExampleContract.deploy(), from: account, addToBlockchain: true })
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

test('passes the requested account and contract to the reader and propagates its error', async () => {
	const reader = createMemoryClient()
	const account = PREFUNDED_ACCOUNTS[0].address
	const address = PREFUNDED_ACCOUNTS[1].address
	const error = new Error('reader failed')
	const read = spyOn(reader, 'readContract').mockRejectedValueOnce(error)
	try {
		await expect(readContract({ client: reader, address, account })).rejects.toBe(error)
		expect(read).toHaveBeenCalledTimes(1)
		expect(read).toHaveBeenCalledWith({ address, abi: ERC20.abi, functionName: 'balanceOf', args: [account] })
	} finally {
		read.mockRestore()
	}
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
}, 20_000) // This test starts a second Bun process and loads the full client.
