/**
 * Promote drafted display text into the shipped dictionary (improvement plan A2).
 *
 * `scripts/draft-zh.mjs` writes the worklist and carries any Chinese written
 * into it; this script copies that wording into `data/skills-zh.json` so the panel
 * can use it. Only drafts that have both a title and a summary are promoted,
 * existing entries are never rewritten, and status stays out of the dictionary:
 * `scripts/audit-skills.mjs` records every promoted skill as `inferred`, which
 * is what the panel shows as an unchecked Chinese description.
 *
 *   node scripts/apply-drafts.mjs            # add missing entries
 *   node scripts/apply-drafts.mjs --check    # fail when a filled draft is missing
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dictionaryPath = path.join(root, 'data/skills-zh.json')
const draftPath = path.join(root, 'paper', 'skills-zh-drafts.json')
const check = process.argv.includes('--check')

const dictionary = JSON.parse(fs.readFileSync(dictionaryPath, 'utf8'))
const drafts = JSON.parse(fs.readFileSync(draftPath, 'utf8')).entries ?? []

const filled = drafts.filter(entry => (entry.titleZh ?? '').trim() !== '' && (entry.summaryZh ?? '').trim() !== '')
const problems = []
const added = []

for (const draft of filled) {
  const wanted = {
    titleZh: draft.titleZh.trim(),
    summaryZh: draft.summaryZh.trim(),
    descriptionZh: (draft.descriptionZh ?? '').trim(),
  }
  const current = dictionary[draft.name]
  if (current === undefined) {
    added.push({ name: draft.name, wanted })
    continue
  }
  if (current.titleZh !== wanted.titleZh || current.summaryZh !== wanted.summaryZh) {
    problems.push(`${draft.name}: the draft and data/skills-zh.json disagree`)
    continue
  }
  if (wanted.descriptionZh !== '' && current.descriptionZh !== wanted.descriptionZh) {
    problems.push(`${draft.name}: descriptionZh differs from the draft`)
  }
}

console.log(`drafts with Chinese: ${filled.length}`)
console.log(`already in the dictionary: ${filled.length - added.length - problems.length}`)
console.log(`to add: ${added.length}`)
if (problems.length > 0) {
  console.error('mismatches:')
  for (const problem of problems) console.error(`  ${problem}`)
}

if (check) {
  if (added.length > 0 || problems.length > 0) {
    console.error('data/skills-zh.json is behind the drafts; run: node scripts/apply-drafts.mjs')
    process.exit(1)
  }
  console.log('the dictionary matches the drafts')
} else {
  if (problems.length > 0) process.exit(1)
  for (const { name, wanted } of added) {
    const entry = { titleZh: wanted.titleZh, summaryZh: wanted.summaryZh }
    if (wanted.descriptionZh !== '') entry.descriptionZh = wanted.descriptionZh
    dictionary[name] = entry
  }
  if (added.length > 0) {
    fs.writeFileSync(dictionaryPath, `${JSON.stringify(dictionary, null, 2)}\n`)
    console.log(`wrote data/skills-zh.json with ${added.length} new ${added.length === 1 ? 'entry' : 'entries'}`)
  } else {
    console.log('nothing to add')
  }
}
