import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import SearchBar from './search-bar'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('react-use', () => ({ useMedia: () => false }))
vi.mock('@/lib/store/use-config', () => ({ useConfigStore: () => false }))
vi.mock('@/lib/store/use-provider', () => ({ useProviderStore: () => ({ initializing: false }) }))
vi.mock('@/lib/constants/defaults', () => ({ EXAMPLE_VALUES: {} }))
vi.mock('@/lib/utils', () => ({ cn: () => '' }))
vi.mock('@/components/ui/button', () => ({ Button: 'button' }))
vi.mock('@/components/ui/input', () => ({ Input: 'input' }))
vi.mock('@/components/ui/label', () => ({ Label: 'label' }))
vi.mock('@/components/ui/skeleton', () => ({ Skeleton: 'span' }))
vi.mock('@/components/common/icons', () => ({ Icons: { paste: 'svg' } }))
vi.mock('@/components/core/example', () => import('./example'))

it('makes Search the only submit button for Enter in the address field', () => {
	const html = renderToStaticMarkup(<SearchBar initialAddress={`0x${'1'.repeat(40)}`} />)
	expect(html).toMatch(/<form[^>]*>.*<input id="target".*<\/form>/)
	expect(html.match(/<button[^>]+>/g)).toEqual([
		expect.stringContaining('type="button"'),
		expect.stringContaining('type="button"'),
		expect.stringContaining('type="submit"'),
	])
	expect(html).toMatch(/type="submit"[^>]*>Search/)
	expect(html).not.toContain('disabled')
})

it('disables Search for malformed input and omits it during hydration', () => {
	expect(renderToStaticMarkup(<SearchBar initialAddress="invalid" />)).toMatch(/type="submit"[^>]*disabled/)
	expect(renderToStaticMarkup(<SearchBar hydrating />)).not.toContain('type="submit"')
})
