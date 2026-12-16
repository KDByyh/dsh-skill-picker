/**
 * Draft display-dictionary entries from the skills installed on this machine
 * (improvement plan A2).
 *
 * The script only reads the skill packages: it collects every installed
 * `SKILL.md`, keeps the original description, records the source path and
 * content fingerprint, and reports which skills the shipped dictionary does not
 * cover yet. Chinese wording is a manual step; anything already written into an
 * earlier draft is preserved, and the dictionary is never filled from here.
 *
 *   node scripts/draft-zh.mjs            # write paper/skills-zh-drafts.json
 *   node scripts/draft-zh.mjs --check    # report coverage without writing
 */

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dictionaryPath = path.join(root, 'data/skills-zh.json')
const draftPath = path.join(root, 'paper', 'skills-zh-drafts.json')
const check = process.argv.includes('--check')

const home = process.env.USERPROFILE ?? process.env.HOME ?? ''
const asarPath = process.env.DSH_APP_ASAR ?? 'D:/dsh/resources/app.asar'

/** True when the text carries more CJK characters than Latin letters. */
function cjkDominant(text) {
  const cjk = (text.match(/[\u3400-\u9fff]/g) ?? []).length
  const latin = (text.match(/[A-Za-z]/g) ?? []).length
  return cjk > latin
}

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

const inventory = collect(roots)
if (fs.existsSync(asarPath)) {
  for (const row of readAsar(asarPath)) {
    if (!inventory.some(existing => existing.name === row.name)) inventory.push(row)
  }
}

const dictionary = JSON.parse(fs.readFileSync(dictionaryPath, 'utf8'))
// The file lists every installed skill, so a refresh never discards wording
// that has already been written or promoted: `applied` says whether the entry
// is in data/skills-zh.json yet.
let previous = new Map()
if (fs.existsSync(draftPath)) {
  const earlier = JSON.parse(fs.readFileSync(draftPath, 'utf8'))
  previous = new Map((earlier.entries ?? []).map(entry => [entry.name, entry]))
}
const rows = inventory
  .map(row => {
    const before = previous.get(row.name) ?? {}
    return {
      name: row.name,
      origin: row.origin,
      sourcePath: row.sourcePath,
      sha256: row.sha256,
      applied: Object.hasOwn(dictionary, row.name),
      // A mixed description counts as Chinese only when it really is: more CJK
      // characters than Latin letters, otherwise a translation is still needed.
      originalLanguage: cjkDominant(row.description) ? 'zh' : 'en',
      original: row.description,
      titleZh: typeof before.titleZh === 'string' ? before.titleZh : '',
      summaryZh: typeof before.summaryZh === 'string' ? before.summaryZh : '',
      descriptionZh: typeof before.descriptionZh === 'string' ? before.descriptionZh : '',
    }
  })
  .sort((a, b) => a.name.localeCompare(b.name))

const uncovered = rows.filter(row => !row.applied)
const written = rows.filter(row => row.titleZh !== '' && row.summaryZh !== '')
const staleEntries = Object.keys(dictionary).filter(name => !inventory.some(row => row.name === name))

console.log(`installed skills: ${inventory.length}`)
console.log(`dictionary entries: ${Object.keys(dictionary).length}`)
console.log(`covered: ${rows.length - uncovered.length}; uncovered: ${uncovered.length}`)
console.log(`drafts with Chinese written: ${written.length}`)
console.log(`uncovered without Chinese: ${uncovered.filter(row => row.titleZh === '' || row.summaryZh === '').length}`)
console.log(`dictionary entries without a local skill: ${staleEntries.length}`)
console.log(`uncovered with a Chinese original: ${uncovered.filter(row => row.originalLanguage === 'zh').length}`)
console.log(`uncovered with an English original: ${uncovered.filter(row => row.originalLanguage === 'en').length}`)
if (check) {
  process.exit(uncovered.length === 0 ? 0 : 1)
}
for (const row of uncovered) {
  console.log(`\n-- ${row.name} [${row.originalLanguage}] ${row.origin} ${row.sourcePath}`)
  console.log(`   ${row.original.slice(0, 400)}`)
}

const draft = {
  generatedAt: new Date().toISOString().slice(0, 10),
  note: 'Generated by scripts/draft-zh.mjs. Every installed skill has a row; `applied` says whether skills-zh.json already has it. Chinese wording is a manual step: an entry reaches the dictionary only through scripts/apply-drafts.mjs, and its status comes from scripts/audit-skills.mjs. Rows for skills that entered the dictionary before this worklist existed keep empty Chinese fields here; their text lives in skills-zh.json.',
  environment: {
    userSkillRoot: path.join(home, '.dsh', 'skills').replace(/\\/g, '/'),
    bundledArchive: fs.existsSync(asarPath) ? asarPath : null,
    installedSkills: inventory.length,
  },
  entries: rows,
}
fs.writeFileSync(draftPath, `${JSON.stringify(draft, null, 2)}\n`)
console.log(`\nwrote ${path.relative(root, draftPath).replace(/\\/g, '/')}`)
