/**
 * Plain-node tests for catalog shaping and the snapshot wrapper, runnable
 * without DSH:
 *   node tests/test.mjs
 */
import assert from 'node:assert/strict'
import path from 'node:path'
import { shapeSkills, estimateCatalogChars } from '../src/shape.mjs'
import { installSnapshotFilter } from '../src/wrap.mjs'
import { canonicalCwd } from '../src/cwd.mjs'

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
assert.deepEqual(entry[1].invocation, skills[1].invocation)
ok('entry keeps all names, drops undescribed prose, preserves metadata')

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

// --- cwd keys --------------------------------------------------------------
const win = path.sep === '\\'
if (win) {
  assert.equal(canonicalCwd('C:/work/alpha/'), 'c:\\work\\alpha')
  assert.equal(canonicalCwd('c:\\work\\alpha'), 'c:\\work\\alpha')
  assert.equal(canonicalCwd('C:\\'), 'c:\\')
  assert.equal(canonicalCwd('C:\\工作 目录\\项目\\'), 'c:\\工作 目录\\项目')
  assert.equal(canonicalCwd('C:\\work\\alpha\\'), canonicalCwd('C:/work/alpha'))
  ok('Windows cwd keys unify drive case, separators, trailing slash, root, spaces, and CJK')
} else {
  assert.equal(canonicalCwd('/work/alpha/'), '/work/alpha')
  ok('POSIX cwd keys drop a trailing slash')
}
assert.equal(canonicalCwd('relative/path'), undefined)
assert.equal(canonicalCwd(''), undefined)
assert.equal(canonicalCwd(undefined), undefined)
ok('relative, empty, and non-string cwd values are rejected')

// --- wrapper: freeze, subagent, restore ------------------------------------
let frozen = new Map()
let live = { level: 'entry', described: ['mma-story'] }
let resolveCalls = 0
const seenCwd = []
const registry = {
  calls: 0,
  async snapshot(input) {
    this.calls += 1
    return { skills, complete: true, echo: input }
  },
}
const warnings = []
const restore = installSnapshotFilter(registry, {
  async resolve({ sessionId, cwd }) {
    resolveCalls += 1
    seenCwd.push(cwd)
    if (!frozen.has(sessionId)) frozen.set(sessionId, { ...live, described: [...live.described] })
    return frozen.get(sessionId)
  },
  get skipSubagents() { return true },
  onWarn: (message) => warnings.push(message),
})

const first = await registry.snapshot({ cwd: 'C:/work/alpha', scope: { session: { header: { id: 's1' } } } })
assert.equal(first.skills[1].description, '')
assert.equal(first.complete, true)
assert.equal(first.echo.cwd, 'C:/work/alpha')
assert.equal(seenCwd.at(-1), canonicalCwd('C:/work/alpha'))
ok('wrapper applies the live selection and preserves snapshot metadata')

live = { level: 'full', described: [] }
const second = await registry.snapshot({ cwd: 'C:/work/alpha', scope: { session: { header: { id: 's1' } } } })
assert.equal(second.skills[1].description, '', 'a conversation must keep the selection it started with')
ok('a session keeps its first selection after the live value changes')

const other = await registry.snapshot({ cwd: 'C:/work/alpha', scope: { session: { header: { id: 's2' } } } })
assert.equal(other.skills[1].description.length, 30, 'a new session reads the new live value')
ok('a later session reads the new live value')

// The real call site puts cwd at the top level; a caller that omits it still
// has the directory on the Session header.
const before = resolveCalls
const fromHeader = await registry.snapshot({ scope: { session: { header: { id: 's3', cwd: 'D:/工作/项目/' } } } })
assert.equal(fromHeader.skills[1].description.length, 30)
assert.equal(resolveCalls, before + 1)
assert.equal(seenCwd.at(-1), canonicalCwd('D:/工作/项目/'))
ok('cwd falls back to the Session header and is canonicalized')

const child = await registry.snapshot({ scope: { session: { header: { id: 's4', origin: 'subagent' } } } })
assert.deepEqual(child.skills, [])
assert.equal(child.complete, true)
assert.equal(resolveCalls, before + 1, 'a subagent must not freeze or resolve')
ok('a subagent session gets no catalog, keeps completeness, and is not frozen')

const fork = await registry.snapshot({
  cwd: 'C:/work/alpha',
  scope: { session: { header: { id: 's5', parentSession: 's1' } } },
})
assert.equal(fork.skills[1].description.length, 30)
assert.notEqual(fork.skills[1].description, '')
ok('a fork with a parentSession but no subagent origin is treated as a normal session')

const anonymous = await registry.snapshot({})
assert.deepEqual(anonymous.skills.map(s => s.name), names)
ok('a call without a session header passes through unshaped')

// Fail-open: only an exception or an unusable resolver result bypasses shaping.
let failing = true
const failingRegistry = {
  async snapshot() { return { skills, complete: false } },
}
const failingRestore = installSnapshotFilter(failingRegistry, {
  async resolve() {
    if (failing) throw new Error('boom')
    return { described: [] }
  },
  get skipSubagents() { return true },
  onWarn: (message) => warnings.push(message),
})
const fallback = await failingRegistry.snapshot({ scope: { session: { header: { id: 's6' } } } })
assert.equal(fallback.skills[1].description.length, 30)
assert.equal(fallback.complete, false)
assert.ok(warnings.some(message => message.includes('catalog left unshaped')))
failing = false
const badSelection = await failingRegistry.snapshot({ scope: { session: { header: { id: 's6' } } } })
assert.equal(badSelection.skills[1].description.length, 30, 'an unusable resolver result also passes through')
failingRestore()
ok('resolver failures and unusable selections fail open with a warning')

restore()
assert.equal(registry.calls > 0 && typeof registry.snapshot, 'function')
const after = await registry.snapshot({ scope: { session: { header: { id: 's1' } } } })
assert.equal(after.skills[1].description.length, 30, 'restore must undo the filter')
ok('disposer restores the original method')

// A later owner of registry.snapshot must not be clobbered by an old disposer.
const registry2 = { async snapshot() { return { skills, complete: true } } }
const restore2 = installSnapshotFilter(registry2, { resolve: async () => ({ level: 'names', described: [] }) })
const newer = async () => ({ skills: [], complete: true })
registry2.snapshot = newer
restore2()
assert.equal(registry2.snapshot, newer, 'restore leaves a newer wrapper in place')
ok('restore does not overwrite a newer wrapper')

console.log(`\n${passed} checks passed`)
