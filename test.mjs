/**
 * Plain-node tests for the catalog shaping, runnable without DSH:
 *   node test.mjs        (or ELECTRON_RUN_AS_NODE=1 "<Desktop exe>" test.mjs)
 */
import assert from 'node:assert/strict'
import { shapeSkills, estimateCatalogChars } from './shape.mjs'
import { installSnapshotFilter } from './wrap.mjs'

const skills = [
  { name: 'mma-story', description: 'a'.repeat(40), invocation: { modelInvocable: true, userInvocable: true } },
  { name: 'mma-story-long-write', description: 'b'.repeat(30), invocation: { modelInvocable: true, userInvocable: true } },
  { name: 'mma-pyomo', description: 'c'.repeat(20), invocation: { modelInvocable: true, userInvocable: true } },
]
const names = skills.map(s => s.name)
let passed = 0
const ok = (label) => { passed += 1; console.log('  ok  ' + label) }

// --- shape -----------------------------------------------------------------
assert.deepEqual(shapeSkills(skills, 'full', []).map(s => s.description.length), [40, 30, 20])
ok('full keeps every description')

const entry = shapeSkills(skills, 'entry', ['mma-story'])
assert.equal(entry.length, 3)
assert.equal(entry[0].description.length, 40)
assert.equal(entry[1].description, '')
assert.equal(entry[2].description, '')
assert.deepEqual(entry.map(s => s.name), names)
ok('entry keeps all names, drops undescribed prose')

const bare = shapeSkills(skills, 'names', ['mma-story'])
assert.ok(bare.every(s => s.description === ''))
assert.equal(bare.length, 3)
ok('names keeps all names, drops every description')

assert.equal(skills[1].description.length, 30, 'input summaries must not be mutated')
ok('input is not mutated')

// --- estimate --------------------------------------------------------------
const fullChars = estimateCatalogChars(skills, 'full', [])
const entryChars = estimateCatalogChars(skills, 'entry', ['mma-story'])
assert.ok(entryChars < fullChars, 'entry must be cheaper than full')
assert.ok(estimateCatalogChars(skills, 'names', []) < entryChars, 'names must be cheapest')
ok('estimates are monotonically cheaper: full > entry > names')

// --- wrapper: freeze, subagent, restore ------------------------------------
const registry = {
  calls: 0,
  async snapshot(input) { this.calls += 1; return { skills, complete: true, echo: input } },
}
let live = { level: 'entry', described: ['mma-story'] }
const restore = installSnapshotFilter(registry, {
  read: () => ({ ...live }),
  get skipSubagents() { return true },
})

const first = await registry.snapshot({ scope: { session: { header: { id: 's1' } } } })
assert.equal(first.skills[1].description, '')
ok('wrapper applies the live selection on first call')

live = { level: 'full', described: [] }
const second = await registry.snapshot({ scope: { session: { header: { id: 's1' } } } })
assert.equal(second.skills[1].description, '', 'a conversation must keep the selection it started with')
ok('a session keeps its first selection after the live value changes')

const other = await registry.snapshot({ scope: { session: { header: { id: 's2' } } } })
assert.equal(other.skills[1].description.length, 30, 'a new session reads the new live value')
ok('a later session reads the new live value')

const child = await registry.snapshot({ scope: { session: { header: { id: 's3', origin: 'subagent' } } } })
assert.deepEqual(child.skills, [])
assert.equal(child.complete, true)
ok('a subagent session gets no catalog but keeps completeness')

const anonymous = await registry.snapshot({})
assert.deepEqual(anonymous.skills.map(s => s.name), names)
ok('a call without a session header passes through unshaped')

restore()
assert.equal(registry.calls > 0 && typeof registry.snapshot, 'function')
const after = await registry.snapshot({ scope: { session: { header: { id: 's1' } } } })
assert.equal(after.skills[1].description.length, 30, 'restore must undo the filter')
ok('disposer restores the original method')

console.log(`\n${passed} checks passed`)
