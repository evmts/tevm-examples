#!/usr/bin/env node
/**
 * Validates every example application under apps/ in evmts/tevm-examples:
 *  1. package.json schema, metadata, license, repository directory, and required scripts.
 *  2. Published-package policy: zero `workspace:*` or cross-app workspace links.
 *  3. Root workspace wiring: every app is covered by root build/test/test:e2e/typecheck & README.md.
 *  4. App README.md integrity: every relative local link exists and every documented `pnpm <script>`
 *     command exists in that app's package.json.
 *  5. Config sanity: tsconfig.json / jsconfig.json parse cleanly.
 *
 * Exports pure validators so scripts/fuzz.mjs can property-test them against randomized inputs.
 *
 * Usage:
 *   node scripts/verify-examples.mjs [--json] [--help]
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REQUIRED_APP_SCRIPTS = ['build', 'dev', 'test', 'test:e2e', 'typecheck']
const DEPENDENCY_SECTIONS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']
const PNPM_BUILTINS = new Set([
	'install',
	'i',
	'add',
	'remove',
	'rm',
	'exec',
	'dlx',
	'run',
	'update',
	'up',
	'list',
	'ls',
	'why',
	'audit',
	'outdated',
	'store',
	'publish',
	'pack',
	'init',
	'env',
	'config',
	'setup',
])

/**
 * Strip single-line and block comments plus trailing commas for JSONC (tsconfig/jsconfig).
 */
export function parseJsonc(raw) {
	if (typeof raw !== 'string') {
		throw new TypeError('JSONC input must be a string')
	}
	let out = ''
	let inString = false
	let escaped = false
	let pendingComma = -1
	let lastToken = ''
	for (let i = 0; i < raw.length; i++) {
		const ch = raw[i]
		const next = raw[i + 1]
		if (inString) {
			out += ch
			if (escaped) {
				escaped = false
			} else if (ch === '\\') {
				escaped = true
			} else if (ch === '"') {
				inString = false
			}
			continue
		}
		if (ch === '"') {
			pendingComma = -1
			lastToken = ch
			inString = true
			out += ch
			continue
		}
		if (ch === '/' && next === '/') {
			while (i < raw.length && !['\n', '\r'].includes(raw[i])) i++
			out += '\n'
			continue
		}
		if (ch === '/' && next === '*') {
			i += 2
			while (i < raw.length && !(raw[i] === '*' && raw[i + 1] === '/')) i++
			if (i >= raw.length) throw new SyntaxError('Unterminated block comment')
			i++
			out += ' '
			continue
		}
		if (!/[ \t\r\n]/.test(ch)) {
			if ((ch === '}' || ch === ']') && pendingComma !== -1) {
				out = out.slice(0, pendingComma)
			}
			pendingComma = ch === ',' && !['', '{', '[', ','].includes(lastToken) ? out.length : -1
			lastToken = ch
		}
		out += ch
	}
	return JSON.parse(out)
}

// Single caret comparator with a numeric release and optional SemVer identifiers.
const numeric = '(?:0|[1-9][0-9]*)'
const prerelease = `(?:${numeric}|[0-9A-Za-z-]*[A-Za-z-][0-9A-Za-z-]*)`
const caretRange = new RegExp(
	`^\\^${numeric}(?:\\.${numeric}(?:\\.${numeric}(?:-${prerelease}(?:\\.${prerelease})*)?(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?)?)?$`,
)

export function isPublishedTevmRange(range) {
	return typeof range === 'string' && caretRange.test(range.trim())
}

/**
 * Validate an example app's package.json manifest and published-package invariants.
 */
export function validateExampleManifest(appDirName, pkg, knownAppNames = new Set()) {
	const errors = []
	if (!pkg || typeof pkg !== 'object' || Array.isArray(pkg)) {
		return [`apps/${appDirName}/package.json: manifest must be a JSON object`]
	}

	if (typeof pkg.name !== 'string' || !pkg.name.startsWith('@tevm/example-')) {
		errors.push(`apps/${appDirName}/package.json: name must start with "@tevm/example-" (got ${String(pkg.name)})`)
	}
	if (typeof pkg.version !== 'string' || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(pkg.version)) {
		errors.push(`apps/${appDirName}/package.json: invalid semver version "${String(pkg.version)}"`)
	}
	if (typeof pkg.description !== 'string' || pkg.description.trim().length < 10) {
		errors.push(`apps/${appDirName}/package.json: description must be >= 10 chars`)
	}
	if (pkg.license !== 'MIT') {
		errors.push(`apps/${appDirName}/package.json: license must be "MIT" (got ${String(pkg.license)})`)
	}
	if (!pkg.repository || typeof pkg.repository !== 'object' || pkg.repository.directory !== `apps/${appDirName}`) {
		errors.push(`apps/${appDirName}/package.json: repository.directory must equal "apps/${appDirName}"`)
	}
	if (pkg.private !== true) {
		errors.push(`apps/${appDirName}/package.json: private must be true`)
	}
	if (Object.hasOwn(pkg, 'publishConfig')) {
		errors.push(`apps/${appDirName}/package.json: publishConfig must be omitted`)
	}

	const scripts = pkg.scripts && typeof pkg.scripts === 'object' ? pkg.scripts : {}
	for (const reqScript of REQUIRED_APP_SCRIPTS) {
		if (typeof scripts[reqScript] !== 'string' || scripts[reqScript].trim().length === 0) {
			errors.push(`apps/${appDirName}/package.json: missing required script "${reqScript}"`)
		}
	}

	// Published-package policy: NO workspace:* links and NO cross-app example dependencies
	const depSections = DEPENDENCY_SECTIONS
	let hasTevmDependency = false
	for (const section of depSections) {
		const deps = pkg[section]
		if (!deps || typeof deps !== 'object') continue
		for (const [depName, range] of Object.entries(deps)) {
			if (depName === 'tevm' || depName.startsWith('@tevm/')) {
				hasTevmDependency = true
				if (!isPublishedTevmRange(range)) {
					errors.push(`apps/${appDirName}/package.json: ${section}.${depName} must use a published caret range`)
				}
			}
			if (typeof range !== 'string' || range.trim().length === 0) {
				errors.push(`apps/${appDirName}/package.json: ${section}.${depName} has empty/non-string version range`)
				continue
			}
			if (range.trim().startsWith('workspace:')) {
				errors.push(
					`apps/${appDirName}/package.json: ${section}.${depName} uses forbidden "${range}" link (examples must use published npm ranges)`,
				)
			}
			if (range.trim().startsWith('file:') || range.trim().startsWith('link:')) {
				errors.push(`apps/${appDirName}/package.json: ${section}.${depName} uses forbidden local link "${range}"`)
			}
			if (knownAppNames.has(depName) || depName.startsWith('@tevm/example-')) {
				errors.push(
					`apps/${appDirName}/package.json: ${section} must not depend on another example package "${depName}"`,
				)
			}
		}
	}
	if (!hasTevmDependency) {
		errors.push(`apps/${appDirName}/package.json: must depend on at least one tevm / @tevm/* package`)
	}

	return errors
}

/** Compare declarations of the same published package across all example consumers. */
export function checkTevmRangeConsistency(manifests) {
	const first = new Map()
	const errors = []
	for (const [dir, pkg] of manifests) {
		for (const section of DEPENDENCY_SECTIONS) {
			for (const [name, raw] of Object.entries(pkg?.[section] ?? {})) {
				if ((name !== 'tevm' && !name.startsWith('@tevm/')) || !isPublishedTevmRange(raw)) continue
				const range = raw.trim()
				const prior = first.get(name)
				if (!prior) {
					first.set(name, { range, dir, section })
				} else if (range !== prior.range) {
					errors.push(`apps/${dir}/package.json: ${section}.${name} uses ${range}, expected ${prior.range} from apps/${prior.dir}/${prior.section}`)
				}
			}
		}
	}
	return errors
}

/**
 * Validate documented `pnpm <cmd>` invocations and relative Markdown links inside an app README.
 */
export function validateReadmeCommands(appDirName, readmeContent, scriptsObj, appDirPath) {
	const errors = []
	if (typeof readmeContent !== 'string' || readmeContent.trim().length === 0) {
		return [`apps/${appDirName}/README.md: README is empty`]
	}

	const scripts = scriptsObj && typeof scriptsObj === 'object' ? scriptsObj : {}

	// 1. Check `pnpm <script>` or `pnpm run <script>` commands in fenced shell code blocks or inline code
	const cmdMatches = readmeContent.matchAll(/`?pnpm\s+(?:run\s+)?([a-zA-Z0-9:_-]+)`?/g)
	for (const match of cmdMatches) {
		const cmd = match[1]
		if (!cmd || cmd.startsWith('-') || PNPM_BUILTINS.has(cmd)) continue
		if (typeof scripts[cmd] !== 'string') {
			errors.push(`apps/${appDirName}/README.md: documents "pnpm ${cmd}", which is missing from package.json scripts`)
		}
	}

	// 2. Check relative Markdown links resolve on disk when appDirPath is supplied
	if (appDirPath) {
		const linkMatches = readmeContent.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)
		for (const match of linkMatches) {
			const rawTarget = (match[1] ?? '').trim()
			if (
				!rawTarget ||
				rawTarget.startsWith('http://') ||
				rawTarget.startsWith('https://') ||
				rawTarget.startsWith('mailto:') ||
				rawTarget.startsWith('#')
			) {
				continue
			}
			const [targetPath] = rawTarget.split('#')
			if (!targetPath) continue
			const resolved = resolve(appDirPath, targetPath)
			if (!existsSync(resolved)) {
				errors.push(`apps/${appDirName}/README.md: broken local link "${rawTarget}"`)
			}
		}
	}

	return errors
}

/**
 * Validate an example app's TypeScript/JavaScript config object.
 */
export function validateExampleConfig(appDirName, configFileName, parsedConfig) {
	const errors = []
	if (!parsedConfig || typeof parsedConfig !== 'object' || Array.isArray(parsedConfig)) {
		return [`apps/${appDirName}/${configFileName}: config must be a JSON object`]
	}
	if (parsedConfig.compilerOptions !== undefined) {
		if (
			typeof parsedConfig.compilerOptions !== 'object' ||
			parsedConfig.compilerOptions === null ||
			Array.isArray(parsedConfig.compilerOptions)
		) {
			errors.push(`apps/${appDirName}/${configFileName}: compilerOptions must be an object`)
		}
	}
	if (parsedConfig.include !== undefined && (!Array.isArray(parsedConfig.include) || parsedConfig.include.some((path) => typeof path !== 'string'))) {
		errors.push(`apps/${appDirName}/${configFileName}: include must be a string array`)
	}
	if (parsedConfig.exclude !== undefined && (!Array.isArray(parsedConfig.exclude) || parsedConfig.exclude.some((path) => typeof path !== 'string'))) {
		errors.push(`apps/${appDirName}/${configFileName}: exclude must be a string array`)
	}
	return errors
}

/**
 * Run full repository verification across root workspace + every example app under apps/.
 */
export function verifyAllExamples(rootDir) {
	const errors = []
	const rootPkg = JSON.parse(readFileSync(resolve(rootDir, 'package.json'), 'utf8'))
	const rootReadme = readFileSync(resolve(rootDir, 'README.md'), 'utf8')
	const appsDir = resolve(rootDir, 'apps')

	const appDirs = readdirSync(appsDir)
		.filter((entry) => statSync(resolve(appsDir, entry)).isDirectory())
		.sort()

	if (appDirs.length === 0) {
		errors.push('No example apps found under apps/')
		return { ok: false, appCount: 0, apps: [], errors }
	}

	const manifests = new Map()
	const knownNames = new Set()
	for (const appDir of appDirs) {
		const pkgPath = resolve(appsDir, appDir, 'package.json')
		if (!existsSync(pkgPath)) {
			errors.push(`apps/${appDir}: missing package.json`)
			continue
		}
		const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
		manifests.set(appDir, pkg)
		if (typeof pkg?.name === 'string') knownNames.add(pkg.name)
	}

	errors.push(...checkTevmRangeConsistency(manifests))
	const summary = []
	for (const appDir of appDirs) {
		const appPath = resolve(appsDir, appDir)
		const pkg = manifests.get(appDir)
		if (!manifests.has(appDir)) continue
		if (!pkg || typeof pkg !== 'object' || Array.isArray(pkg)) {
			errors.push(...validateExampleManifest(appDir, pkg, knownNames))
			continue
		}

		errors.push(...validateExampleManifest(appDir, pkg, knownNames))

		// Verify root package.json wires this app into build, test, test:e2e, and typecheck
		for (const rootScript of ['build', 'test', 'test:e2e', 'typecheck']) {
			const cmd = rootPkg.scripts?.[rootScript] ?? ''
			if (!cmd.includes(`--filter ${pkg.name}`)) {
				errors.push(`package.json: root "${rootScript}" script does not filter "${pkg.name}"`)
			}
		}

		// Verify root README mentions the app directory
		if (!rootReadme.includes(`\`${appDir}\``)) {
			errors.push(`README.md: root README does not document example app "${appDir}"`)
		}

		// Verify app README exists, commands match scripts, and links resolve
		const readmePath = resolve(appPath, 'README.md')
		if (!existsSync(readmePath)) {
			errors.push(`apps/${appDir}: missing README.md`)
		} else {
			const readme = readFileSync(readmePath, 'utf8')
			errors.push(...validateReadmeCommands(appDir, readme, pkg.scripts, appPath))
		}

		// Verify tsconfig.json or jsconfig.json parses cleanly
		const configFile = existsSync(resolve(appPath, 'tsconfig.json'))
			? 'tsconfig.json'
			: existsSync(resolve(appPath, 'jsconfig.json'))
				? 'jsconfig.json'
				: null
		if (!configFile) {
			errors.push(`apps/${appDir}: missing tsconfig.json or jsconfig.json`)
		} else {
			try {
				const parsed = parseJsonc(readFileSync(resolve(appPath, configFile), 'utf8'))
				errors.push(...validateExampleConfig(appDir, configFile, parsed))
			} catch (err) {
				errors.push(
					`apps/${appDir}/${configFile}: failed to parse JSONC: ${err instanceof Error ? err.message : String(err)}`,
				)
			}
		}

		summary.push({
			dir: appDir,
			name: pkg.name,
			scripts: Object.keys(pkg.scripts ?? {}).length,
			configFile,
		})
	}

	return {
		ok: errors.length === 0,
		appCount: appDirs.length,
		apps: summary,
		errors,
	}
}

const isEntrypoint = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isEntrypoint) {
	if (process.argv.includes('--help') || process.argv.includes('-h')) {
		console.log(`verify-examples — Validate every example app's package.json, published-pkg policy, README commands, and configs

Usage:
  node scripts/verify-examples.mjs [options]

Options:
  --json         Emit JSON validation report
  -h, --help     Show this help message`)
		process.exit(0)
	}

	const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
	const report = verifyAllExamples(rootDir)

	if (process.argv.includes('--json')) {
		console.log(JSON.stringify(report, null, 2))
	} else if (report.ok) {
		console.log(
			`verify-examples OK: validated ${report.appCount} example apps (${report.apps.map((a) => a.name).join(', ')}) — manifests, published-package policy, root wiring, README commands/links, and configs clean.`,
		)
	} else {
		console.error(`verify-examples FAILED (${report.errors.length} issue(s)):`)
		for (const err of report.errors) {
			console.error(`  - ${err}`)
		}
	}
	process.exit(report.ok ? 0 : 1)
}
