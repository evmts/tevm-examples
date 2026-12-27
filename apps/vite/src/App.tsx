import { ConnectButton } from '@rainbow-me/rainbowkit'

import { useState } from 'react'
import './app.css'
import { EthersExample } from './EthersExample'
import { SolEditor } from './SolEditor'
import { WagmiEvents } from './wagmi/WagmiEvents'
import { WagmiReads } from './wagmi/WagmiReads'
import { WagmiWrites } from './wagmi/WagmiWrites'

export function App() {
	const [selectedComponent, selectComponent] = useState<keyof typeof components>('editor')

	const components = {
		editor: <SolEditor />,
		reads: <WagmiReads />,
		writes: <WagmiWrites />,
		events: <WagmiEvents />,
		ethers: <EthersExample />,
	} as const

	return (
		<main className="lab">
			<header>
				<h1>Tevm example</h1>
				<ConnectButton />
			</header>
			<div role="group" className="lab-switcher" aria-label="Example">
				{Object.keys(components).map((component) => (
					<button
						key={component}
						type="button"
						aria-pressed={selectedComponent === component}
						onClick={() => selectComponent(component as keyof typeof components)}
					>
						{component}
					</button>
				))}
			</div>
			<section aria-labelledby="lab-heading">
				<h2 id="lab-heading">{selectedComponent}</h2>
				<div hidden={selectedComponent !== 'editor'}>{components.editor}</div>
				{selectedComponent !== 'editor' && components[selectedComponent]}
			</section>
		</main>
	)
}
