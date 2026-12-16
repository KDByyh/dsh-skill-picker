/**
 * Audit the display dictionary against the skills actually installed on this
 * machine, and keep the provenance record current.
 *
 * Sources scanned, in order: the user skill root, every profile's
 * `node_modules`, and the skills bundled inside the DSH archive when its path
 * is known. Each source records its own `SKILL.md` path and a content
 * fingerprint; when a fingerprint moves, the entry is reported as `stale`
 * instead of silently keeping a stale claim.
 *
 * The record file holds the manual part (`status`, `fidelity`, `note`); this
 * script never invents those, it only carries them over and refreshes the
 * source path and fingerprint.
 *
 *   node scripts/audit-skills.mjs            # refresh paper/skills-zh-sources.json
 *   node scripts/audit-skills.mjs --check    # report drift, change nothing
 *
 * Read-only with respect to every skill package; the only file it writes is
 * the record inside this repository. Not part of `npm test`: it describes the
 * machine it runs on.
 */

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const recordPath = path.join(root, 'paper', 'skills-zh-sources.json')
const dictionaryPath = path.join(root, 'data/skills-zh.json')
const check = process.argv.includes('--check')

const home = process.env.USERPROFILE ?? process.env.HOME ?? ''
const asarPath = process.env.DSH_APP_ASAR ?? 'D:/dsh/resources/app.asar'
const statuses = ['verified', 'inferred', 'missing', 'stale']

/** Parse the subset of YAML frontmatter this repository relies on. */
function frontmatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)
  if (match === null) return { name: null, description: '' }
  const fm = match[1]
  const name = (/^name:\s*(.+)$/m.exec(fm) ?? [])[1]
  const block = /^description:\s*(\||>|)[+-]?\s*\r?\n((?:[ \t]+.*\r?\n?)+)/m.exec(fm)
  let description = ''
  if (block !== null) description = block[2].split(/\r?\n/).map(line => line.trim()).join(' ').trim()
  if (description === '') description = ((/^description:\s*(.+)$/m.exec(fm) ?? [])[1] ?? '').trim()
  return {
    name: name === undefined ? null : name.trim().replace(/^['"]|['"]$/g, ''),
    description: description.replace(/\s+/g, ' '),
  }
}

/** Walk a directory tree, yielding `SKILL.md` files up to `depth` levels down. */
function* walk(dir, depth) {
  let entries
  try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return }
  for (const entry of entries) {
    if (entry.name === '.bin' || entry.name === '.ignored') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (depth > 0) yield* walk(full, depth - 1)
    } else if (entry.name === 'SKILL.md') yield full
  }
}

function collect(roots) {
  const rows = []
  const seen = new Set()
  for (const source of roots) {
    for (const file of walk(source.root, source.deep ? 8 : 2)) {
      const text = fs.readFileSync(file, 'utf8')
      const meta = frontmatter(text)
      if (meta.name === null || seen.has(meta.name)) continue
      seen.add(meta.name)
      rows.push({
        name: meta.name,
        description: meta.description,
        origin: source.kind,
        sourcePath: path.relative(path.dirname(source.root), file).replace(/\\/g, '/'),
        sha256: crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16),
      })
    }
  }
  return rows
}

/** Read the header JSON and every `SKILL.md` out of an ASAR archive. */
function readAsar(file) {
  const fd = fs.openSync(file, 'r')
  try {
    const chunk = Buffer.alloc(1 << 24)
    const read = fs.readSync(fd, chunk, 0, chunk.length, 0)
    const head = chunk.subarray(0, read)
    const start = head.indexOf('{')
    if (start < 0) throw new Error('asar: no header JSON')
    let depth = 0
    let inString = false
    let escaped = false
    let end = -1
    for (let i = start; i < head.length; i += 1) {
      const char = head[i]
      if (inString) {
        if (escaped) escaped = false
        else if (char === 0x5c) escaped = true
        else if (char === 0x22) inString = false
        continue
      }
      if (char === 0x22) inString = true
      else if (char === 0x7b) depth += 1
      else if (char === 0x7d) {
        depth -= 1
        if (depth === 0) { end = i + 1; break }
      }
    }
    if (end < 0) throw new Error('asar: unterminated header JSON')
    const header = JSON.parse(head.subarray(start, end).toString('utf8'))
    const base = end + ((4 - (end % 4)) % 4)
    const rows = []
    const stack = [[header, '']]
    while (stack.length > 0) {
      const [node, prefix] = stack.pop()
      for (const [name, child] of Object.entries(node.files ?? {})) {
        const here = prefix === '' ? name : `${prefix}/${name}`
        if (child.files) { stack.push([child, here]); continue }
        if (!/\/SKILL\.md$/.test(here)) continue
        const size = Number(child.size)
        const buffer = Buffer.alloc(size)
        fs.readSync(fd, buffer, 0, size, base + Number(child.offset))
        const text = buffer.toString('utf8')
        const meta = frontmatter(text)
        if (meta.name === null) continue
        rows.push({
          name: meta.name,
          description: meta.description,
          origin: 'bundled',
          sourcePath: here,
          sha256: crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16),
        })
      }
    }
    return rows
  } finally {
    fs.closeSync(fd)
  }
}

const roots = [{ kind: 'user', root: path.join(home, '.dsh', 'skills'), deep: false }]
const profilesRoot = path.join(home, '.dsh', 'profiles')
for (const profile of fs.existsSync(profilesRoot) ? fs.readdirSync(profilesRoot) : []) {
  const modules = path.join(profilesRoot, profile, 'node_modules')
  if (fs.existsSync(modules)) roots.push({ kind: 'plugin', root: modules, deep: true })
}

let bundled = []
if (fs.existsSync(asarPath)) {
  bundled = readAsar(asarPath)
} else {
  console.error(`note: no archive at ${asarPath}; bundled skills are not audited (set DSH_APP_ASAR)`)
}

const inventory = collect(roots)
const seen = new Set(inventory.map(row => row.name))
for (const row of bundled) {
  if (seen.has(row.name)) continue
  seen.add(row.name)
  inventory.push(row)
}

const dictionary = JSON.parse(fs.readFileSync(dictionaryPath, 'utf8'))
let previous = { entries: [] }
if (fs.existsSync(recordPath)) previous = JSON.parse(fs.readFileSync(recordPath, 'utf8'))
const previousByName = new Map(previous.entries.map(entry => [entry.name, entry]))

const entries = []
const drifts = []
for (const name of Object.keys(dictionary)) {
  const meta = dictionary[name]
  const source = seen.has(name) ? inventory.find(row => row.name === name) : null
  const before = previousByName.get(name) ?? null
  // Status is carried over, never invented: a missing source with a previous
  // `verified` claim becomes `stale`, and a changed fingerprint does too. Any
  // other drift is reported so a human can re-review it.
  let status = before?.status ?? (source === null ? 'missing' : 'inferred')
  if (!statuses.includes(status)) status = 'inferred'
  if (source === null) {
    if (before?.status === 'verified') { status = 'stale'; drifts.push(name) }
  } else if (before?.source?.sha256 !== undefined && before.source.sha256 !== source.sha256) {
    status = 'stale'
    drifts.push(name)
  } else if (before === null) {
    status = 'inferred'
  } else if (before.source?.path !== source.sourcePath) {
    drifts.push(name)
  }
  entries.push({
    name,
    titleZh: meta.titleZh ?? '',
    group: meta.group ?? 'extension',
    status,
    proposed: before?.proposed ?? null,
    fidelity: before?.fidelity ?? 'unreviewed',
    checkedAt: before?.checkedAt ?? null,
    source: source === null ? null : {
      type: 'skill-md',
      origin: source.origin,
      path: source.sourcePath,
      sha256: source.sha256,
    },
    note: before?.note ?? '尚未逐项复核',
  })
}

const summary = entries.reduce((acc, entry) => { acc[entry.status] = (acc[entry.status] ?? 0) + 1; return acc }, {})
console.log(`installed skills: ${inventory.length}`)
console.log(`dictionary entries: ${entries.length}`, summary)
if (drifts.length > 0) console.log(`source changed or moved: ${drifts.join(', ')}`)

if (check) {
  const before = JSON.stringify(previous.entries ?? [])
  const after = JSON.stringify(entries)
  if (before !== after) {
    console.error('paper/skills-zh-sources.json is out of date; run: node scripts/audit-skills.mjs')
    process.exit(1)
  }
  console.log('the provenance record is up to date')
} else {
  const record = {
    generatedAt: new Date().toISOString().slice(0, 10),
    dictionary: 'skills-zh.json',
    environment: {
      userSkillRoot: path.join(home, '.dsh', 'skills').replace(/\\/g, '/'),
      pluginSkillRoots: path.join(home, '.dsh', 'profiles', '<profile>', 'node_modules').replace(/\\/g, '/'),
      bundledArchive: fs.existsSync(asarPath) ? asarPath : null,
      installedSkills: inventory.length,
      byOrigin: inventory.reduce((acc, row) => { acc[row.origin] = (acc[row.origin] ?? 0) + 1; return acc }, {}),
    },
    entries,
  }
  fs.writeFileSync(recordPath, `${JSON.stringify(record, null, 2)}\n`)
  console.log(`wrote ${path.relative(root, recordPath).replace(/\\/g, '/')}`)
}
