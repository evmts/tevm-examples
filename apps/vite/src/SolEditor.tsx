import { useQuery } from '@tanstack/react-query'
import { highlight, languages } from 'prismjs'
import 'prismjs/components/prism-core'
import 'prismjs/themes/prism.css' //Example style, you can use another
import { useEffect, useState } from 'react'
import Editor from 'react-simple-code-editor'
import { v4 as uuidv4 } from 'uuid'
import type { MessageResult } from './SolcWorker'

const failedWorkers = new WeakSet<Worker>()
const startupError = 'Could not start the Solidity compiler. Reload the page to retry.'

export const solcWorkerCompile = (worker: Worker, code: string, signal?: AbortSignal) => {
	if (failedWorkers.has(worker)) return Promise.reject(new Error(startupError))
	const id = uuidv4()
	return new Promise<MessageResult['result']>((resolve, reject) => {
		const cleanup = () => {
			signal?.removeEventListener('abort', onAbort)
			worker.removeEventListener('message', onMessage)
			worker.removeEventListener('error', onError)
		}
		const onAbort = () => {
			cleanup()
			reject(new DOMException('Compilation cancelled', 'AbortError'))
		}
		const onMessage = ({ data }: MessageEvent<MessageResult>) => {
			if (data.result.id !== id) return
			cleanup()
			if (data.success) resolve(data.result)
			else reject(new Error(data.error || 'Compilation failed.'))
		}
		const onError = (event: ErrorEvent) => {
			event.preventDefault()
			cleanup()
			failedWorkers.add(worker)
			reject(new Error(startupError))
		}
		signal?.addEventListener('abort', onAbort)
		worker.addEventListener('message', onMessage)
		worker.addEventListener('error', onError)
		worker.postMessage({ code, id })
	})
}

languages.solidity = languages.extend('clike', {
	'class-name': {
		pattern: /(\b(?:contract|enum|interface|library|new|struct|using)\s+)(?!\d)[\w$]+/,
		lookbehind: true,
	},
	keyword:
		/\b(?:_|anonymous|as|assembly|assert|break|calldata|case|constant|constructor|continue|contract|default|delete|do|else|emit|enum|event|external|for|from|function|if|import|indexed|inherited|interface|internal|is|let|library|mapping|memory|modifier|new|payable|pragma|private|public|pure|require|returns?|revert|selfdestruct|solidity|storage|struct|suicide|switch|this|throw|using|var|view|while)\b/,
	operator: /=>|->|:=|=:|\*\*|\+\+|--|\|\||&&|<<=?|>>=?|[-+*/%^&|<>!=]=?|[~?]/,
})

languages.insertBefore('solidity', 'keyword', {
	builtin:
		/\b(?:address|bool|byte|u?int(?:8|16|24|32|40|48|56|64|72|80|88|96|104|112|120|128|136|144|152|160|168|176|184|192|200|208|216|224|232|240|248|256)?|string|bytes(?:[1-9]|[12]\d|3[0-2])?)\b/,
})

languages.insertBefore('solidity', 'number', {
	version: {
		pattern: /([<>]=?|\^)\d+\.\d+\.\d+\b/,
		lookbehind: true,
		alias: 'number',
	},
})
export const SolEditor = () => {
	const [code, setCode] = useState(
		`// SPDX-License-Identifier: MIT
pragma solidity >0.8.0;

contract AddNumbers {
  // Function to add two numbers
  function add(uint256 a, uint256 b) public pure returns (uint256) {
    return a + b;
  }
}
`,
	)
	const [worker, setWorker] = useState<Worker>()
	useEffect(() => {
		const compiler = new Worker(new URL('./SolcWorker.ts', import.meta.url), { type: 'module' })
		// Startup can fail before the first query subscribes or between drafts.
		const onFailure = (event: ErrorEvent) => {
			event.preventDefault()
			failedWorkers.add(compiler)
		}
		compiler.addEventListener('error', onFailure)
		setWorker(compiler)
		return () => {
			compiler.removeEventListener('error', onFailure)
			compiler.terminate()
		}
	}, [])
	const {
		data: artifacts,
		isLoading,
		error,
	} = useQuery<MessageResult['result'], Error>({
		queryKey: ['artifacts', code],
		enabled: Boolean(worker),
		queryFn: ({ signal }) => solcWorkerCompile(worker!, code, signal),
		retry: false,
	})

	return (
		<div>
			<h3>
				<label htmlFor="source">Edit the Solidity contract</label>
			</h3>
			<Editor
				textareaId="source"
				className="lab-source"
				value={code}
				onValueChange={(code) => setCode(code)}
				highlight={(code) => highlight(code, languages.solidity, 'solidity')}
				padding={10}
				style={{
					fontFamily: '"Fira code", "Fira Mono", monospace',
					fontSize: 14,
				}}
			/>
			<h3>Tevm compiler</h3>
			<p>
				The editor runs <a href="https://docs.soliditylang.org/en/latest/installing-solidity.html">Solidity</a> in a
				browser worker. Edit the contract to see the compiled artifacts or compiler diagnostics below.
			</p>
			{error ? (
				<p role="alert">{error.message || String(error)}</p>
			) : artifacts ? (
				<pre>
					<code>{JSON.stringify(artifacts, null, 2)}</code>
				</pre>
			) : isLoading ? (
				<div role="status">Compiling the contract…</div>
			) : null}
		</div>
	)
}
