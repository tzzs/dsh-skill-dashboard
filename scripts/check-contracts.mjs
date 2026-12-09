/**
 * Verifies agent-facing contract claims against the shipped plugin source.
 *
 * Every assertion here replaces a sentence in docs/CONTRACT.md or the READMEs.
 * It runs in CI via `npm run contracts` (called by `npm run ci`).
 */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const root = new URL('..', import.meta.url)
const read = (path) => readFile(new URL(path, root), 'utf8')

const index = await read('skill-dashboard/index.js')
const client = await read('skill-dashboard/client.js')
const localeEn = JSON.parse(await read('skill-dashboard/locale/en.json'))
const localeZh = JSON.parse(await read('skill-dashboard/locale/zh.json'))
const manifest = JSON.parse(await read('skill-dashboard/package.json'))
const readme = await read('skill-dashboard/README.md')
const readmeZh = await read('skill-dashboard/README.zh.md')
const rootReadme = await read('README.md')
const rootReadmeZh = await read('README.zh.md')

/** Split the client source around the embedded CSS template literal. */
const cssStart = client.indexOf('const CSS = `')
const cssEnd = client.indexOf('`;', cssStart)
assert.ok(cssStart >= 0 && cssEnd > cssStart, 'client.js: the embedded CSS block was not found')
const css = client.slice(cssStart + 'const CSS = `'.length, cssEnd)

/** Strip locale dictionary entries so they cannot be mistaken for emitted error codes. */
const codeSource = client.split('\n').filter((line) => !/^\s*'[A-Za-z0-9._-]+':\s*'/.test(line)).join('\n')

/** Error codes a source can put into a JSON failure body. */
function emittedCodes(source) {
  const found = new Set()
  for (const pattern of [
    /\bfailure\(\s*'([a-z0-9-]+)'/g,
    /\bfail\(\s*\d+\s*,\s*'([a-z0-9-]+)'/g,
    /\bok:\s*false[\s\S]{0,240}?\bcode:\s*'([a-z0-9-]+)'/g,
  ]) {
    for (const match of source.matchAll(pattern)) found.add(match[1])
  }
  return found
}

const emitted = new Set([...emittedCodes(index), ...emittedCodes(codeSource)])
const emittedNames = new Set([...emitted].filter((code) => !['default', 'filesystem', 'host', 'offline'].includes(code)))

const localized = new Set(
  Object.keys(localeEn).filter((key) => key.startsWith('error.')).map((key) => key.slice('error.'.length)),
)

// Known gaps, pinned so they can never grow silently:
const KNOWN_UNLOCALIZED = ['invalid-skill', 'not-a-skill', 'unknown-ref', 'unsupported-media-type']
const KNOWN_DEAD = ['install-failed', 'not-installable', 'not-installed', 'update-failed']

// ------------------------------------------------------------------ transport
assert.deepEqual(
  ['/skill-dashboard/state', '/skill-dashboard/action', '/skill-dashboard/discover', '/skill-dashboard/preview']
    .filter((path) => !index.includes(`'${path}'`)),
  [],
  'CONTRACT §3/§4: an exact Host route is missing',
)
assert.deepEqual(
  ['skill-dashboard/state', 'skill-dashboard/action', 'skill-dashboard/discover', 'skill-dashboard/preview']
    .filter((path) => !client.includes(`'${path}'`)),
  [],
  'CONTRACT §3: a relative client fetch path is missing',
)

// -------------------------------------------------------------- action surface
const dispatched = new Set([...index.matchAll(/case '([a-z-]+)':/g)]
  .map((match) => match[1])
  .filter((name) => ['set-invocation', 'remove', 'restore', 'keep', 'cleanup', 'install', 'update', 'check-updates', 'refresh'].includes(name)))
assert.equal(dispatched.size, 9, 'CONTRACT §4: an action verb is no longer dispatched')

// --------------------------------------------------------------- error codes
const unlocalized = [...emittedNames].filter((code) => !localized.has(code)).sort()
assert.deepEqual(
  unlocalized.filter((code) => !KNOWN_UNLOCALIZED.includes(code)),
  [],
  'CONTRACT §5: a live error code has no localized message',
)

const deadKeys = [...localized].filter((code) => !index.includes(`'${code}'`) && !codeSource.includes(`'${code}'`)).sort()
assert.deepEqual(
  deadKeys.filter((code) => !KNOWN_DEAD.includes(code)),
  [],
  'README: a locale error key is never emitted',
)

// ------------------------------------------------------------ diagnosis policy
const policy = index.slice(index.indexOf('export const DIAGNOSIS_POLICY'), index.indexOf('export const DIAGNOSIS_POLICY') + 240)
assert.match(policy, /activeDays:\s*14/, 'CONTRACT §8.1: activeDays drifted')
assert.match(policy, /staleDays:\s*30/, 'CONTRACT §8.1: staleDays drifted')
assert.match(policy, /watchDays:\s*3/, 'CONTRACT §8.1: watchDays drifted')

// ---------------------------------------------------------------- client CSS
const classes = new Set([...css.matchAll(/\.([A-Za-z_][A-Za-z0-9_-]*)/g)].map((match) => match[1]))
assert.deepEqual(
  [...classes].filter((name) => !name.startsWith('skd-')),
  [],
  'CONTRACT §6: a CSS class lost its skd- prefix',
)
for (const match of css.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
  const prefix = css.slice(Math.max(0, match.index - 80), match.index)
  assert.match(prefix, /var\(--(?:dsw|ds)-[a-z0-9-]+,\s*$/, `CONTRACT §6: literal color ${match[0]} outside a host-token fallback`)
}
for (const match of css.matchAll(/!important/g)) {
  const before = css.slice(0, match.index)
  const selector = before.slice(Math.max(before.lastIndexOf('}'), 0) + 1, before.lastIndexOf('{')).trim().replace(/\s+/g, ' ')
  assert.match(selector, /^\.skd-(previewRoot|page \*)/, `CONTRACT §6: !important on ${selector}`)
}

// ------------------------------------------------------------- runtime registry
const registryStart = index.indexOf('export const RUNTIME_REGISTRY = [')
const registry = [...index.slice(registryStart, index.indexOf('\n]', registryStart))
  .matchAll(/id: '([a-z-]+)',\s*\n\s*title: '([^']+)'/g)].map((match) => match[2])
assert.equal(registry.length >= 15, true, 'README: the coding-agent registry shrank')

// The README names a representative subset; every name it does mention must exist.
const listed = rootReadme.match(/Detects coding agents that read skill directories \(including ([^)]+)\)/)
assert.ok(listed, 'README: the coding-agent list is missing')
assert.deepEqual(
  listed[1].replace(/,? and /, ', ').split(',').map((title) => title.trim()).filter(Boolean)
    .filter((title) => !registry.includes(title)),
  [],
  'README: an advertised coding agent is not in RUNTIME_REGISTRY',
)

// --------------------------------------------------------------- README claims
// No magic numbers in prose: the shipped dictionary size is a fact of the code,
// computed above as `localized.size`, not something a README should pin.
const countClaim = /\b\d+\s+(?:host |service |localized )?error codes?/i
const countClaimZh = /\d+\s*个[^。\n]{0,10}错误码/
assert.equal(countClaim.test(rootReadme), false, 'README: prose pins an error-code count that code owns')
assert.equal(countClaim.test(readme), false, 'plugin README: prose pins an error-code count that code owns')
assert.equal(countClaimZh.test(rootReadmeZh), false, 'README.zh: prose pins an error-code count that code owns')
assert.equal(countClaimZh.test(readmeZh), false, 'plugin README.zh: prose pins an error-code count that code owns')
assert.equal(manifest.name, '@tanzz/dsh-skill-dashboard', 'CONTRACT §1: package name drifted')

console.log(`contracts: ${emitted.size} live error codes, ${deadKeys.length} dead locale keys, ${classes.size} CSS classes checked`)
