import { useState } from 'react'
import { useContractEvent } from 'wagmi'
import { WagmiMintExample } from '../contracts/WagmiMintExample.sol'
import { stringify } from '../utils/stringify'
import { deployment, MintNetwork } from './MintNetwork'

export const WagmiEvents = () => <MintNetwork>{() => <Transfers />}</MintNetwork>

function Transfers() {
	const [events, setEvents] = useState<unknown[]>([])

	useContractEvent({
		...WagmiMintExample.events.Transfer,
		...deployment,
		listener: (logs: unknown[]) => setEvents((previous) => [...previous, ...logs]),
	})

	if (!events.length) return <p role="status">Waiting for transfer events…</p>
	return (
		<div style={{ display: 'flex', flexDirection: 'column-reverse' }}>
			{events.map((event, i) => (
				<div key={i}>
					<div>Event {i + 1}</div>
					<div>{stringify(event)}</div>
				</div>
			))}
		</div>
	)
}
