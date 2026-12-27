import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { SolEditor, solcWorkerCompile } from './SolEditor'

it('renders the draft without allocating a compiler during render', () => {
	const client = new QueryClient()
	const html = renderToStaticMarkup(
		<QueryClientProvider client={client}>
			<SolEditor />
		</QueryClientProvider>,
	)
	expect(html).toContain('AddNumbers')
	client.clear()
})

it('drops both worker listeners when compilation is cancelled', async () => {
	const worker = Object.assign(new EventTarget(), { postMessage: vi.fn() })
	const remove = vi.spyOn(worker, 'removeEventListener')
	const controller = new AbortController()
	const result = solcWorkerCompile(worker as unknown as Worker, 'contract Draft {}', controller.signal)
	controller.abort()
	await expect(result).rejects.toMatchObject({ name: 'AbortError' })
	expect(remove).toHaveBeenCalledWith('message', expect.any(Function))
	expect(remove).toHaveBeenCalledWith('error', expect.any(Function))
})

it('rejects later edits immediately if the worker failed to load', async () => {
	const worker = Object.assign(new EventTarget(), { postMessage: vi.fn() }) as unknown as Worker
	const first = solcWorkerCompile(worker, 'contract Draft {}')
	worker.dispatchEvent(new Event('error'))
	await expect(first).rejects.toThrow('Reload the page')
	await expect(solcWorkerCompile(worker, 'contract Edited {}')).rejects.toThrow('Reload the page')
	expect(worker.postMessage).toHaveBeenCalledTimes(1)
})
