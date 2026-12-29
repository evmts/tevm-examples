import { formatUnits } from 'viem'

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const tokens = new Intl.NumberFormat('en-US', { useGrouping: false, maximumFractionDigits: 4 })
const smallTokens = new Intl.NumberFormat('en-US', { useGrouping: false, maximumFractionDigits: 7 })

/** USD inputs are in dollars. Token inputs are integers in the smallest unit. */
export function formatCurrency(amount: string | number | bigint, symbol: string, decimals: number) {
	if (symbol === 'USD') return { displayed: dollars.format(amount as number | bigint | `${number}`) }

	const exact = formatUnits(BigInt(amount), decimals) as `${number}`
	const magnitude = exact.startsWith('-') ? exact.slice(1) : exact

	// Compare normalized decimal strings below 0.0001, where four places could hide the balance.
	if (magnitude.startsWith('0.0000')) {
		const minimum = symbol === 'ETH' ? '0.00001' : symbol === 'MATIC' ? '0.0000001' : '0.0001'
		const bound = exact.startsWith('-') ? `>-${minimum}` : `<${minimum}`
		return { exact, displayed: magnitude < minimum ? bound : smallTokens.format(exact) }
	}

	return { exact, displayed: tokens.format(exact) }
}
