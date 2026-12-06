import { createMemoryClient, PREFUNDED_ACCOUNTS } from 'tevm'
import { encodeFunctionData } from 'viem'
import { DeployableExampleContract } from './e2e/DeployableExampleContract.s.sol'
import { ERC20 } from 'tevm/contract'
import { expect, test } from 'bun:test'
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

if (process.env.RPC_URL) {
	test('reads the configured fork', async () => {
		expect(await readContract()).toBe(BigInt(1))
	})
}
