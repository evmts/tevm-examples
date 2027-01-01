import type { EthersMintExample } from './contracts/EthersMintExample.sol'

type IsAny<T> = 0 extends 1 & T ? true : false

// Fails `pnpm typecheck` if the ABI type stops resolving and degrades to `any`.
export const abiIsAny: IsAny<typeof EthersMintExample.abi> = false
