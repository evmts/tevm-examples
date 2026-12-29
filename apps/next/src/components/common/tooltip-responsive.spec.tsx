import { renderToStaticMarkup } from 'react-dom/server'
import { useMedia } from 'react-use'
import { expect, it, vi } from 'vitest'
import CurrencyAmount from './currency-amount'

vi.mock('react-use', () => ({ useMedia: vi.fn() }))
vi.mock('@/lib/utils', () => ({ cn: () => '' }))
vi.mock('@/components/common/icons', () => import('./icons'))
vi.mock('@/components/common/tooltip-responsive', () => import('./tooltip-responsive'))
vi.mock('@/components/ui/button', () => import('../ui/button'))
vi.mock('@/components/ui/popover', () => import('../ui/popover'))
vi.mock('@/components/ui/tooltip', () => import('../ui/tooltip'))

it.each([
	{ width: 767, coarse: false, popover: true },
	{ width: 767, coarse: true, popover: true },
	{ width: 768, coarse: true, popover: true },
	{ width: 1024, coarse: true, popover: true },
	{ width: 1024, coarse: false, popover: false },
])('renders a keyboard button for one wei at $width px (coarse pointer: $coarse)', ({ width, coarse, popover }) => {
	vi.mocked(useMedia).mockImplementation((query) => {
		if (query === '(min-width: 768px)') return width >= 768
		if (query === '(pointer: coarse)') return coarse
		throw new Error(`Unexpected media query: ${query}`)
	})

	const html = renderToStaticMarkup(<CurrencyAmount amount="1" icon={false} />)
	expect(html).toContain('&lt;0.00001')
	expect(html).toMatch(/^<button /)
	expect(html).not.toContain('disabled')
	expect(html).not.toContain('tabindex="-1"')
	expect(html.includes('aria-haspopup="dialog"')).toBe(popover)
})
