import { useMemo, type FC } from 'react'
import { formatCurrency } from './format-currency'

import { Icons } from '@/components/common/icons'
import TooltipResponsive from '@/components/common/tooltip-responsive'

type CurrencyAmountProps = {
	amount: string | number | bigint
	symbol?: 'ETH' | 'MATIC' | 'USD' | string
	decimals?: number
	icon?: boolean
}

/**
 * @notice A component to display a currency amount with its symbol or icon
 * @param amount Integer base units for tokens or the dollar amount for USD
 * @param symbol The symbol of the currency (default: 'ETH')
 * @param decimals The decimals of the currency (default: 18 for ETH)
 * @param icon Whether to display the icon of the currency (default: true)
 */
const CurrencyAmount: FC<CurrencyAmountProps> = ({ amount = 0, symbol = 'ETH', decimals = 18, icon = true }) => {
	const { exact, displayed } = useMemo(() => formatCurrency(amount, symbol, decimals), [amount, symbol, decimals])

	if (exact === undefined || exact === '0') return <span>{displayed}</span>
	const hasIcon = icon && (symbol === 'ETH' || symbol === 'MATIC')

	return (
		<TooltipResponsive
			trigger={
				<span className="inline-flex items-center gap-1">
					{icon && symbol === 'ETH' ? (
						<Icons.ethereum className="size-4" />
					) : icon && symbol === 'MATIC' ? (
						<Icons.polygon className="mr-2 size-4" />
					) : null}{' '}
					{displayed} <span className={hasIcon ? 'sr-only' : undefined}>{symbol}</span>
				</span>
			}
			content={`${exact} ${symbol}`}
			classNameTrigger="w-min whitespace-nowrap"
		/>
	)
}

export default CurrencyAmount
