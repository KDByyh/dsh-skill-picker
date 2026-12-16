/**
 * Measure what each detail level is worth on the skills actually installed.
 *
 * Reads every top-level `SKILL.md` (and `*.md` skill file) under the given roots,
 * builds catalog summaries the way the filesystem provider does (description
 * capped at 500 characters), then reports rendered size per level.
 *
 *   ELECTRON_RUN_AS_NODE=1 "<Desktop exe>" scripts/measure.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { shapeSkills, estimateCatalogChars } from '../src/shape.mjs'

const roots = [
  path.join(process.env.USERPROFILE ?? '', '.dsh', 'skills'),
]
const CAP = 500

function frontmatter(file) {
  let text
  try { text = fs.readFileSync(file, 'utf8') } catch { return null }
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)
  if (match === null) return null
  const fm = match[1]
  const name = (/^name:\s*(.+)$/m.exec(fm) ?? [])[1]
  const block = /^description:\s*(\||>|)[+-]?\s*\r?\n((?:[ \t]+.*\r?\n?)+)/m.exec(fm)
  let description = ''
  if (block !== null) description = block[2].split(/\r?\n/).map(l => l.trim()).join(' ').trim()
  if (description === '') description = ((/^description:\s*(.+)$/m.exec(fm) ?? [])[1] ?? '').trim()
  if (name === undefined || description === '') return null
  return {
    name: name.trim().replace(/^['"]|['"]$/g, ''),
    description: description.replace(/\s+/g, ' ').slice(0, CAP),
    invocation: { modelInvocable: true, userInvocable: true },
  }
}

function collect(root) {
  const out = []
  let entries = []
  try { entries = fs.readdirSync(root, { withFileTypes: true }) } catch { return out }
  for (const entry of entries) {
    const candidate = entry.isDirectory()
      ? path.join(root, entry.name, 'SKILL.md')
      : entry.isFile() && entry.name.endsWith('.md') ? path.join(root, entry.name) : undefined
    if (candidate === undefined) continue
    const summary = frontmatter(candidate)
    if (summary !== null) out.push(summary)
  }
  return out
}

const seen = new Set()
const skills = []
for (const root of roots) {
  for (const skill of collect(root)) {
    if (seen.has(skill.name)) continue
    seen.add(skill.name)
    skills.push(skill)
  }
}

// Approximate token heuristic: CJK ~1 token, ASCII ~1/3.5.
function tokens(chars) {
  return Math.round(chars / 2.3)
}

const described = (await import('../src/shape.mjs')).DEFAULT_DESCRIBED
console.log(`skills: ${skills.length}`)
console.log(`described by default: ${described.length} -> ${described.join(', ')}\n`)

const rows = []
for (const level of ['full', 'entry', 'names']) {
  const shaped = shapeSkills(skills, level, described)
  const chars = estimateCatalogChars(shaped, level, described)
  rows.push({ level, chars, tokens: tokens(chars), unsaved: chars === 0 ? 0 : Math.round((1 - chars / estimateCatalogChars(skills, 'full', [])) * 100) })
}
const base = rows[0]
for (const row of rows) {
  const saved = row.level === 'full' || base.chars === 0 ? '—' : `-${String(Math.round((1 - row.chars / base.chars) * 100))}%`
  console.log(`${row.level.padEnd(6)} ${String(row.chars).padStart(7)} chars  ~${String(row.tokens).padStart(5)} tok  ${saved}`)
}

const missing = described.filter(name => !seen.has(name))
if (missing.length > 0) console.log(`\nnot installed (ignored): ${missing.join(', ')}`)
