'use client'

import { useEffect, useState } from 'react'

type CopyCommandProps = {
	command: string
	className?: string
	label?: string
}

export function CopyCommand({command, className = 'ex-install', label = 'command'}: CopyCommandProps) {
	const [status, setStatus] = useState<'Copy' | 'Copied' | 'Retry'>('Copy')

	useEffect(() => {
		if (status !== 'Copied') return
		const timer = setTimeout(() => setStatus('Copy'), 1800)
		return () => clearTimeout(timer)
	}, [status])

	async function copy() {
		try {
			await navigator.clipboard.writeText(command)
			setStatus('Copied')
		} catch {
			setStatus('Retry')
		}
	}

	return (
		<div className={className}>
			<code>{command}</code>
			<button type="button" onClick={copy} aria-label={`${status} ${label}`} aria-live="polite">
				{status}
			</button>
		</div>
	)
}
