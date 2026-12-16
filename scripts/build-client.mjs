/**
 * Build `client.js` from `src/client-entry.mjs`, or verify that the checked-in
 * artifact is current.
 *
 * The browser module table loads classic scripts that call
 * `window.__ModuleLoader__.load({ id, factory })`; it cannot import an ES
 * module. The build therefore strips the top-level `export` keywords and wraps
 * the body in the lazy factory. Nothing else is transformed.
 *
 *   node scripts/build-client.mjs
 *   node scripts/build-client.mjs --check
 */

import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sourcePath = path.join(root, 'src/client-entry.mjs')
const outputPath = path.join(root, 'client.js')
const manifestPath = path.join(root, 'package.json')
const recordPath = path.join(root, 'paper', 'skills-zh-sources.json')
const check = process.argv.includes('--check')

const [source, manifestText] = await Promise.all([
  fs.readFile(sourcePath, 'utf8'),
  fs.readFile(manifestPath, 'utf8'),
])
const manifest = JSON.parse(manifestText)

// The display dictionary is a build input: it ships inside client.js so the
// browser half needs no extra route or runtime fetch.
const dictionaryPath = path.join(root, 'data/skills-zh.json')
const skillsZh = JSON.parse(await fs.readFile(dictionaryPath, 'utf8'))
if (!skillsZh || typeof skillsZh !== 'object' || Array.isArray(skillsZh)) {
  throw new Error('data/skills-zh.json: expected an object keyed by skill name')
}
for (const [name, meta] of Object.entries(skillsZh)) {
  const object = meta && typeof meta === 'object' && !Array.isArray(meta)
  if (!name.trim() || !object) {
    throw new Error(`data/skills-zh.json: invalid entry for ${name}`)
  }
  const text = key => !Object.hasOwn(meta, key) || (typeof meta[key] === 'string' && meta[key].trim() !== '')
  const aliasesOk = !Object.hasOwn(meta, 'aliases') ||
    (Array.isArray(meta.aliases) && meta.aliases.every(alias => typeof alias === 'string' && alias.trim() !== ''))
  const groupOk = !Object.hasOwn(meta, 'group') || ['system', 'extension'].includes(meta.group)
  if (!text('titleZh') || !text('summaryZh') || !text('descriptionZh') || !aliasesOk || !groupOk) {
    throw new Error(`data/skills-zh.json: invalid entry for ${name}`)
  }
}

// Provenance is a build input too: the panel decides what to show from the
// status of each entry, so a entry without a reviewed record would silently
// present an unverified Chinese text as the description. The record comes
// from `scripts/audit-skills.mjs` and is refreshed against the local install.
const statuses = ['verified', 'inferred', 'missing', 'stale']
let record
try {
  record = JSON.parse(await fs.readFile(recordPath, 'utf8'))
} catch (error) {
  throw new Error(`paper/skills-zh-sources.json is unreadable (${error?.code ?? error?.message}); run: node scripts/audit-skills.mjs`)
}
const recorded = new Map(
  (Array.isArray(record?.entries) ? record.entries : [])
    .filter(entry => entry !== null && typeof entry === 'object' && typeof entry.name === 'string')
    .map(entry => [entry.name, entry]),
)
for (const [name, meta] of Object.entries(skillsZh)) {
  const entry = recorded.get(name)
  if (entry === undefined) {
    throw new Error(`paper/skills-zh-sources.json: no record for ${name}; run: node scripts/audit-skills.mjs`)
  }
  if (!statuses.includes(entry.status)) {
    throw new Error(`paper/skills-zh-sources.json: invalid status for ${name}`)
  }
  const source = entry.source
  const hasSource = source !== null && typeof source === 'object' &&
    typeof source.path === 'string' && source.path !== '' &&
    typeof source.sha256 === 'string' && source.sha256 !== ''
  if (entry.status !== 'missing' && !hasSource) {
    throw new Error(`paper/skills-zh-sources.json: ${name} is ${entry.status} without a source path and fingerprint`)
  }
  skillsZh[name] = { ...meta, status: entry.status }
}
const skillsZhLiteral = JSON.stringify(JSON.stringify(skillsZh))

if (/^import\s/m.test(source)) {
  throw new Error('src/client-entry.mjs must not contain top-level imports; the client bundle is a single script')
}
if (/^export\s+default\s/m.test(source)) {
  throw new Error('src/client-entry.mjs must not contain a default export')
}

/** Strip only line-leading `export ` keywords; identifiers and comments stay untouched. */
const body = source.replace(/^export\s+/gm, '')

const banner = [
  '/**',
  ' * GENERATED FILE — do not edit.',
  ' *',
  ' * Source: client-entry.mjs (the canonical implementation).',
  ' * Regenerate: node scripts/build-client.mjs',
  ' */',
].join('\n')

const output = `${banner}
window.__ModuleLoader__.load({
  id: ${JSON.stringify(manifest.name)},
  factory(require) {
    const React = require('react')
    let ReactDOM
    try { ReactDOM = require('react-dom') } catch { ReactDOM = undefined }

${body}

    return {
      inject: ['slots'],
      apply(ctx) {
        registerClient(ctx, React, {
          createPortal: ReactDOM !== null && ReactDOM !== undefined && typeof ReactDOM.createPortal === 'function'
            ? ReactDOM.createPortal
            : undefined,
          skillsZh: JSON.parse(${skillsZhLiteral}),
        })
      },
    }
  },
})
`

let current = null
try {
  current = await fs.readFile(outputPath, 'utf8')
} catch (error) {
  if (error?.code !== 'ENOENT') throw error
}

if (check) {
  if (current === null) {
    console.error('client.js is missing; run: node scripts/build-client.mjs')
    process.exit(1)
  }
  if (current !== output) {
    const expected = output.split('\n')
    const actual = current.split('\n')
    const index = expected.findIndex((line, position) => line !== actual[position])
    console.error(`client.js is out of date at line ${index + 1}; run: node scripts/build-client.mjs`)
    console.error(`expected: ${JSON.stringify(expected[index] ?? '<eof>')}`)
    console.error(`actual:   ${JSON.stringify(actual[index] ?? '<eof>')}`)
    process.exit(1)
  }
  console.log('client.js is up to date')
} else {
  await fs.writeFile(outputPath, output, 'utf8')
  console.log(`wrote ${path.relative(root, outputPath)}`)
}
