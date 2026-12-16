/**
 * Plain-node tests for the browser half: pure state helpers plus a fake
 * `window.__ModuleLoader__` that captures the generated bundle and exercises
 * its Slot registration without a DOM.
 *
 *   node tests/client-test.mjs
 */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

import {
  ENTRY_ID,
  LEVELS,
  PANEL_CSS,
  SLOT,
  SYSTEM_PREFIXES,
  TEXT,
  describedCount,
  effectiveSelection,
  estimateChars,
  estimateTokens,
  findSkillGroups,
  normalizePreference,
  normalizeState,
  panelAnchor,
  setDescribed,
  skillDetails,
  stateUrl,
} from '../src/client-entry.mjs'

let passed = 0
const ok = (label) => { passed += 1; console.log('  ok  ' + label) }

assert.deepEqual(LEVELS, ['full', 'entry', 'names'])
assert.equal(SLOT, 'conversation.input.left')
assert.equal(ENTRY_ID, 'skill-picker')
ok('static contract constants match the Host')

assert.ok(PANEL_CSS.includes('.dsh-sp'))
assert.ok(PANEL_CSS.includes('.sp-segments'))
assert.ok(PANEL_CSS.includes("dsh-sp[data-compact='true']"))
assert.ok(PANEL_CSS.includes('var(--dsw-alias-bg-overlay)'))
assert.ok(PANEL_CSS.includes('accent-color'))
ok('the panel stylesheet is namespaced and uses theme tokens only')

// Compact rows: a 38px disclosure bar, a 0fr/1fr detail fold, separators
// instead of per-row boxes, and a 44px floor for touch pointers.
assert.ok(PANEL_CSS.includes('.sp-item-toggle'))
assert.ok(PANEL_CSS.includes("data-open='true'] { grid-template-rows: 1fr; }"))
assert.ok(PANEL_CSS.includes("aria-expanded='true'] .sp-item-chevron"))
assert.ok(PANEL_CSS.includes('.sp-item + .sp-item { border-block-start'))
assert.ok(PANEL_CSS.includes('@media (pointer: coarse)'))
assert.ok(PANEL_CSS.includes('min-height: 44px'))
assert.ok(PANEL_CSS.includes('.sp-toolbar'))
assert.ok(!PANEL_CSS.includes('.sp-row'), 'the old full-width row rules must be gone')
assert.ok(!PANEL_CSS.includes('.sp-summary'), 'the old two-line summary clamp must be gone')
ok('rows collapse to one 38px bar with a per-row detail fold')

const base = 'http://127.0.0.1:60680/'
assert.equal(
  stateUrl(base, 'C:\\工作 目录\\项目', 's1'),
  'http://127.0.0.1:60680/dsh-skill-picker/state?cwd=C%3A%5C%E5%B7%A5%E4%BD%9C+%E7%9B%AE%E5%BD%95%5C%E9%A1%B9%E7%9B%AE&sessionId=s1',
)
assert.equal(stateUrl('', undefined, undefined), 'http://localhost/dsh-skill-picker/state')
ok('stateUrl encodes cwd and session id and keeps a usable default origin')

assert.deepEqual(normalizePreference({ level: 'everything', described: ['a', 'a', 3] }), { level: 'entry', described: ['a'] })
assert.deepEqual(normalizePreference(null), { level: 'entry', described: [] })
assert.deepEqual(setDescribed(['b', 'a'], 'c', true), ['a', 'b', 'c'])
assert.deepEqual(setDescribed(['b', 'a'], 'a', false), ['b'])
ok('preferences are normalized and described names toggle deterministically')

const state = normalizeState({
  skills: [{ name: 'a', description: 'one' }, { name: 'b' }, null, { nope: 1 }],
  preference: { level: 'entry', described: ['a'] },
  locked: { level: 'names', described: [] },
})
assert.deepEqual(state.skills, [{ name: 'a', description: 'one' }, { name: 'b', description: '' }])
assert.deepEqual(state.preference, { level: 'entry', described: ['a'] })
assert.deepEqual(state.locked, { level: 'names', described: [] })
assert.equal(normalizeState({}).locked, null)
assert.throws(() => normalizeState(null))
ok('state payloads drop malformed rows and default missing fields')

const skills = [
  { name: 'a', description: 'one' },
  { name: 'b', description: '' },
  { name: 'c', description: 'three' },
]
assert.equal(describedCount(skills, { level: 'full', described: [] }), 2)
assert.equal(describedCount(skills, { level: 'entry', described: ['a', 'b', 'missing'] }), 1)
assert.equal(describedCount(skills, { level: 'names', described: ['a'] }), 0)
assert.deepEqual(effectiveSelection({ level: 'entry', described: [] }, { level: 'names', described: [] }), { level: 'names', described: [] })
assert.deepEqual(effectiveSelection({ level: 'entry', described: [] }, null), { level: 'entry', described: [] })
ok('the chip counts only selected skills that still have a description')

// Display dictionary: exact groups win, unknown skills stay user-facing, and a
// query reaches the Chinese title, the alias and the collapsed group.
const zh = {
  office: {
    titleZh: '办公文档处理',
    summaryZh: '创建或编辑文档',
    descriptionZh: '创建或编辑办公文件',
    aliases: ['表格'],
    group: 'extension',
  },
  'dsh-doc': { titleZh: 'DSH 文档', group: 'extension' },
  'diagnose-windows-sandbox-acl': { titleZh: '权限诊断', aliases: ['权限不足'], group: 'system' },
}
const roster = [
  { name: 'office', description: 'Create or edit Office files' },
  { name: 'dsh-doc', description: 'DSH docs' },
  { name: 'diagnose-windows-sandbox-acl', description: 'ACL repair' },
  { name: 'unknown-skill', description: 'Something else' },
  { name: 'dsh-internal', description: 'internal helper' },
]
const baseGroups = findSkillGroups(roster, '', zh)
assert.deepEqual(baseGroups.extension.map(row => row.skill.name), ['office', 'dsh-doc', 'unknown-skill', 'dsh-internal'])
assert.deepEqual(baseGroups.system.map(row => row.skill.name), ['diagnose-windows-sandbox-acl'])
assert.equal(baseGroups.systemTotal, 1)
assert.equal(baseGroups.searching, false)
assert.deepEqual(SYSTEM_PREFIXES, [])
assert.deepEqual(
  findSkillGroups(roster, '', zh, ['dsh-']).system.map(row => row.skill.name),
  ['diagnose-windows-sandbox-acl', 'dsh-internal'],
  'an exact group overrides a matching prefix',
)
assert.deepEqual(findSkillGroups(roster, '表格', zh).extension.map(row => row.skill.name), ['office'])
assert.deepEqual(findSkillGroups(roster, '权限不足', zh).system.map(row => row.skill.name), ['diagnose-windows-sandbox-acl'])
assert.equal(findSkillGroups(roster, 'ＡＣＬ', zh).system.length, 1)
const onlySystem = findSkillGroups(roster, 'ACL', zh)
assert.equal(onlySystem.extension.length, 0)
assert.equal(onlySystem.system.length, 1)
assert.equal(onlySystem.systemTotal, 1)
assert.equal(onlySystem.searching, true)
assert.deepEqual(findSkillGroups(roster, 'something else', zh).extension.map(row => row.skill.name), ['unknown-skill'])
assert.equal(findSkillGroups(roster, 'zzz', zh).extension.length + findSkillGroups(roster, 'zzz', zh).system.length, 0)
// A translation is searchable and rides on the row, so the row can render it
// without a second lookup; a skill without a dictionary entry stays undefined.
const translated = findSkillGroups(roster, '办公文件', zh)
assert.deepEqual(translated.extension.map(row => row.skill.name), ['office'])
assert.equal(translated.extension[0].descriptionZh, '创建或编辑办公文件')
assert.equal(baseGroups.extension.find(row => row.skill.name === 'unknown-skill').descriptionZh, undefined)
ok('the display dictionary groups skills and widens search without touching the selection')

// Expanded-row content: a reviewed translation stands alone; an unchecked
// rewrite comes after the original description and carries its own label; a
// skill with no local document says so instead of guessing from its name.
assert.deepEqual(
  skillDetails({ description: 'Do it', descriptionZh: '做它', summaryZh: '摘要', status: 'verified' }),
  [{ kind: 'translation', text: '做它', zh: true }],
)
assert.deepEqual(
  skillDetails({ description: 'Do it', descriptionZh: '做它', summaryZh: '摘要' }),
  [{ kind: 'translation', text: '做它', zh: true }],
  'a row without provenance keeps the pre-0.6 behavior',
)
assert.deepEqual(skillDetails({ description: 'Do it', summaryZh: '摘要' }), [
  { kind: 'original', label: TEXT.originalLabel, text: 'Do it', zh: false },
  { kind: 'summary', label: TEXT.summaryLabel, text: '摘要', zh: true },
])
assert.deepEqual(skillDetails({ description: 'Do it', descriptionZh: '做它', status: 'inferred' }), [
  { kind: 'original', label: TEXT.originalLabel, text: 'Do it', zh: false },
  { kind: 'unverified', label: TEXT.unverifiedLabel, text: '做它', zh: true },
])
assert.deepEqual(skillDetails({ description: 'Do it', summaryZh: '摘要', status: 'inferred' }), [
  { kind: 'original', label: TEXT.originalLabel, text: 'Do it', zh: false },
  { kind: 'unverified', label: TEXT.unverifiedLabel, text: '摘要', zh: true },
])
assert.deepEqual(skillDetails({ description: 'Do it', descriptionZh: '做它', status: 'stale' }), [
  { kind: 'original', label: TEXT.originalLabel, text: 'Do it', zh: false },
  { kind: 'unverified', label: TEXT.staleLabel, text: '做它', zh: true },
])
assert.deepEqual(skillDetails({ description: 'Do it', descriptionZh: '做它', summaryZh: '摘要', status: 'missing' }), [
  { kind: 'original', label: TEXT.originalLabel, text: 'Do it', zh: false },
  { kind: 'pending', text: TEXT.pendingNote, zh: true },
])
assert.deepEqual(skillDetails({ descriptionZh: '做它', summaryZh: '摘要', status: 'missing' }), [
  { kind: 'pending', text: TEXT.pendingNote, zh: true },
])
assert.deepEqual(skillDetails({ description: 'Do it' }), [
  { kind: 'original', label: TEXT.originalLabel, text: 'Do it', zh: false },
])
assert.deepEqual(skillDetails({ description: '  ', descriptionZh: '   ', summaryZh: null }), [
  { kind: 'empty', text: TEXT.noDetails, zh: false },
])
assert.deepEqual(skillDetails(), [{ kind: 'empty', text: TEXT.noDetails, zh: false }])
ok('expanded rows prefer a reviewed translation and label everything else')

// The shipped dictionary and its provenance record must agree: the build
// refuses to embed a translation whose status it cannot find.
const dictionary = JSON.parse(await readFile(new URL('../data/skills-zh.json', import.meta.url), 'utf8'))
const record = JSON.parse(await readFile(new URL('../paper/skills-zh-sources.json', import.meta.url), 'utf8'))
const recorded = new Map(record.entries.map(entry => [entry.name, entry]))
let verified = 0
let inferred = 0
let missing = 0
for (const [name, meta] of Object.entries(dictionary)) {
  const entry = recorded.get(name)
  assert.ok(entry !== undefined, `${name} must have a provenance record`)
  assert.ok(['verified', 'inferred', 'missing', 'stale'].includes(entry.status), `${name} has a valid status`)
  if (entry.status === 'missing') {
    assert.equal(entry.source, null, `${name} is missing and must not claim a source`)
    missing += 1
    continue
  }
  assert.ok(entry.source !== null && entry.source.path !== '' && entry.source.sha256 !== '', `${name} needs a source path and fingerprint`)
  if (entry.status === 'verified') verified += 1
  else inferred += 1
  // A skill whose original description is already Chinese only needs the short
  // summary; anything else must carry a translation as well.
  const zh = typeof meta.descriptionZh === 'string' ? meta.descriptionZh.trim() : ''
  const summary = typeof meta.summaryZh === 'string' ? meta.summaryZh.trim() : ''
  assert.ok(zh !== '' || summary !== '', `${name} needs Chinese text for the panel`)
}
assert.equal(verified + inferred + missing, Object.keys(dictionary).length)
assert.equal(verified, 5, 'the five line-by-line translations are the reviewed ones')
assert.ok(Object.keys(dictionary).length >= 92, 'the dictionary covers every skill installed here')
ok('every dictionary entry has a provenance record with a matching status')

// Popover placement: above while there is room, below when the chip is high on
// the page, and never taller than the side it takes.
assert.deepEqual(
  panelAnchor({ left: 100, top: 600, bottom: 626 }, { width: 1000, height: 800 }),
  { left: 100, width: 400, bottom: 208, maxHeight: 584 },
)
assert.deepEqual(
  panelAnchor({ left: 100, top: 200, bottom: 226 }, { width: 1000, height: 800 }),
  { left: 100, width: 400, top: 234, maxHeight: 558 },
)
assert.deepEqual(
  panelAnchor({ left: 100, top: 100, bottom: 120 }, { width: 1000, height: 400 }),
  { left: 100, width: 400, top: 128, maxHeight: 264 },
)
assert.deepEqual(
  panelAnchor({ left: 900, top: 600, bottom: 626 }, { width: 1000, height: 800 }),
  { left: 592, width: 400, bottom: 208, maxHeight: 584 },
)
assert.equal(panelAnchor({ left: 0, top: 600, bottom: 626 }, { width: 200, height: 800 }).width, 240)
assert.equal(panelAnchor({ left: 0, top: 600, bottom: 626 }, { width: 300, height: 800 }).left, 8)
// Tall windows stop at the 600px cap, and a short anchor space is used as-is
// instead of forcing a 120px floor that would overflow the viewport.
assert.equal(panelAnchor({ left: 100, top: 2000, bottom: 2026 }, { width: 1000, height: 3000 }).maxHeight, 600)
assert.equal(panelAnchor({ left: 100, top: 100, bottom: 120 }, { width: 1000, height: 160 }).maxHeight, 84)
ok('popover placement flips below, stays inside the viewport, and caps its height')

assert.equal(estimateChars(skills, 'full', []), (1 + 8 + 3) + (1 + 8) + (1 + 8 + 5))
assert.equal(estimateChars(skills, 'names', ['a', 'c']), 3 * 9)
assert.equal(estimateChars(skills, 'entry', ['a']), 3 * 9 + 3)
assert.equal(estimateTokens(23), 10)
ok('character and token estimates follow the catalog line framing')

// --- generated bundle -------------------------------------------------------
let registration
globalThis.window = {
  __ModuleLoader__: {
    load(value) { registration = value },
  },
}
await import('../client.js')
assert.ok(registration !== undefined, 'client.js must register with the module loader')
assert.equal(registration.id, 'dsh-skill-picker')
assert.equal(typeof registration.factory, 'function')

const React = { createElement: () => ({}) }
const plugin = registration.factory((specifier) => {
  if (specifier === 'react') return React
  if (specifier === 'react-dom') return { createPortal: (node) => node }
  throw new Error(`unexpected require ${specifier}`)
})
assert.deepEqual(plugin.inject, ['slots'])
assert.equal(typeof plugin.apply, 'function')
assert.equal(plugin.clientInject, undefined, 'the obsolete clientInject export must not survive')

let registered
plugin.apply({
  slots: {
    inject(owner, callback) {
      assert.equal(owner, SLOT)
      callback()
    },
    register(options, component) {
      registered = { options, component }
      return () => {}
    },
  },
})
assert.deepEqual(registered.options, { name: SLOT, id: ENTRY_ID, order: 40, label: TEXT.chip })
assert.equal(typeof registered.component, 'function')
ok('the generated bundle registers the chip into conversation.input.left')

console.log(`\n${passed} checks passed`)
