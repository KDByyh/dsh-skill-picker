/**
 * Unit tests for the durable store and the state route, plus the projection that
 * proves a shaped snapshot is what the published catalog carries.
 *
 *   node route-test.mjs
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { createSkillStore, normalizeSelection } from './store.mjs'
import { createStateRoute, normalizeCwd, ROUTE_PATH } from './route.mjs'
import { shapeSkills } from './shape.mjs'

let passed = 0
const ok = (label) => { passed += 1; console.log('  ok  ' + label) }
const tempFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'skill-picker-')), 'state.json')

const CWD = path.resolve('C:/work/alpha')
const OTHER_CWD = path.resolve('C:/work/beta')
const DEFAULTS = { level: 'entry', described: ['mma-story'] }
const SKILLS = [
  { name: 'mma-story', description: 'novel toolbox' },
  { name: 'mma-pyomo', description: 'optimization' },
]
/** A realistic clock: retention pruning compares against it, so a 1970 timestamp would look expired. */
const FIXED_NOW = Date.UTC(2026, 5, 1, 12)
const clock = () => FIXED_NOW
const DAY = 24 * 60 * 60 * 1000

const url = ({ cwd = CWD, sessionId } = {}) =>
  `${ROUTE_PATH}?cwd=${encodeURIComponent(cwd)}${sessionId === undefined ? '' : `&sessionId=${encodeURIComponent(sessionId)}`}`

// ---------------------------------------------------------------- store ----
{
  const file = tempFile()
  const store = createSkillStore({ file, now: clock })
  await store.load()
  assert.deepEqual(store.preference(CWD, DEFAULTS), DEFAULTS)
  assert.equal(store.frozen('s1'), undefined)
  ok('a missing state file falls back to defaults')

  store.setPreference(CWD, { level: 'names', described: ['mma-pyomo', 'mma-pyomo', 'BAD NAME'] })
  await store.flush()
  assert.deepEqual(store.preference(CWD, DEFAULTS), { level: 'names', described: ['mma-pyomo'] })
  ok('setPreference normalizes and dedupes names')

  const reopened = createSkillStore({ file, now: clock })
  await reopened.load()
  assert.deepEqual(reopened.preference(CWD, DEFAULTS), { level: 'names', described: ['mma-pyomo'] })
  ok('preferences survive a store reload')

  // First freeze wins; a second call with another selection is ignored.
  const frozen = store.freeze('s1', { level: 'entry', described: ['mma-story'] }, CWD)
  assert.deepEqual(frozen, { level: 'entry', described: ['mma-story'] })
  assert.deepEqual(store.freeze('s1', { level: 'names', described: [] }, CWD), frozen)
  await store.flush()
  const again = createSkillStore({ file, now: clock })
  await again.load()
  assert.deepEqual(again.frozen('s1'), frozen)
  ok('a Session freeze is idempotent and survives a reload')

  assert.deepEqual(store.preference(OTHER_CWD, DEFAULTS), DEFAULTS)
  ok('preferences are per directory')
}

{
  // Retention: a stale freeze is dropped on load, a fresh one kept.
  const file = tempFile()
  const store = createSkillStore({ file, now: clock })
  await store.load()
  store.freeze('fresh', DEFAULTS, CWD)
  await store.flush()
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
  raw.freezes.stale = { level: 'entry', described: [], frozenAt: FIXED_NOW - 31 * DAY }
  fs.writeFileSync(file, JSON.stringify(raw))
  const reloaded = createSkillStore({ file, now: clock })
  await reloaded.load()
  assert.equal(reloaded.frozen('fresh').level, 'entry')
  assert.equal(reloaded.frozen('stale'), undefined)
  ok('freezes older than the retention window are pruned')
}

assert.deepEqual(normalizeSelection({ level: 'bogus' }, { level: 'entry', described: [] }), { level: 'entry', described: [] })
assert.equal(normalizeCwd('relative/path'), undefined)
assert.equal(normalizeCwd(''), undefined)
assert.equal(normalizeCwd('C:/work/alpha/'), path.resolve('C:/work/alpha'))
ok('input normalization rejects relative cwd and unknown levels')

// ---------------------------------------------------------------- route ----
{
  const store = createSkillStore({ file: tempFile() })
  await store.load()
  const route = createStateRoute({
    store,
    defaultSelection: DEFAULTS,
    listSkills: async () => SKILLS,
  })

  const initial = await route.handle({ method: 'GET', url: url({ sessionId: 's1' }), headers: {} })
  assert.equal(initial.status, 200)
  assert.deepEqual(initial.body.skills, SKILLS)
  assert.deepEqual(initial.body.preference, DEFAULTS)
  assert.equal(initial.body.locked, null)
  ok('GET returns skills, the directory preference, and no lock')

  // The point of the split: merely opening the picker must not freeze anything,
  // because a freeze forces the catalog to stay at that selection.
  let frozenByGet = false
  const spy = createSkillStore({ file: tempFile() })
  await spy.load()
  const spyRoute = createStateRoute({ store: spy, defaultSelection: DEFAULTS, listSkills: async () => SKILLS })
  await spyRoute.handle({ method: 'GET', url: url({ sessionId: 's1' }), headers: {} })
  frozenByGet = spy.frozen('s1') !== undefined
  assert.equal(frozenByGet, false)
  ok('GET never freezes a Session')

  const put = await route.handle({
    method: 'PUT',
    url: url({ sessionId: 's1' }),
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ level: 'names', described: [] }),
  })
  assert.equal(put.status, 200)
  assert.deepEqual(put.body.preference, { level: 'names', described: [] })
  assert.equal(put.body.locked, null)
  ok('PUT stores the directory preference and still reports no lock')

  const other = await route.handle({ method: 'GET', url: url({ cwd: OTHER_CWD }), headers: {} })
  assert.deepEqual(other.body.preference, DEFAULTS)
  ok('another directory keeps its own preference')

  // Now freeze s1 the way catalog publication does, and check the route reports it.
  store.freeze('s1', { level: 'entry', described: ['mma-pyomo'] }, CWD)
  const locked = await route.handle({ method: 'GET', url: url({ sessionId: 's1' }), headers: {} })
  assert.deepEqual(locked.body.locked, { level: 'entry', described: ['mma-pyomo'] })
  const unlocked = await route.handle({ method: 'GET', url: url({ sessionId: 's2' }), headers: {} })
  assert.equal(unlocked.body.locked, null)
  ok('locked reports exactly the frozen Session selection')

  const badLevel = await route.handle({
    method: 'PUT', url: url(), headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ level: 'everything', described: [] }),
  })
  assert.equal(badLevel.status, 400)
  ok('PUT rejects an unknown level')

  const badJson = await route.handle({ method: 'PUT', url: url(), headers: { 'content-type': 'application/json' }, body: '{' })
  assert.equal(badJson.status, 400)
  const badType = await route.handle({ method: 'PUT', url: url(), headers: { 'content-type': 'text/plain' }, body: '{}' })
  assert.equal(badType.status, 415)
  const badMethod = await route.handle({ method: 'DELETE', url: url(), headers: {} })
  assert.equal(badMethod.status, 405)
  assert.equal(badMethod.headers.allow, 'GET, PUT')
  const noCwd = await route.handle({ method: 'GET', url: ROUTE_PATH, headers: {} })
  assert.equal(noCwd.status, 400)
  const relative = await route.handle({ method: 'GET', url: `${ROUTE_PATH}?cwd=relative`, headers: {} })
  assert.equal(relative.status, 400)
  ok('route rejects bad level, JSON, content type, method, and cwd')

  const tooBig = await route.handle({
    method: 'PUT', url: url(), headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ level: 'entry', described: ['a'], pad: 'x'.repeat(70 * 1024) }),
  })
  assert.equal(tooBig.status, 413)
  ok('PUT rejects an oversized body')

  const wrongPath = await route.handle({ method: 'GET', url: '/elsewhere', headers: {} })
  assert.equal(wrongPath.status, 404)
  ok('the handler answers 404 outside its exact path')
}

// --------------------------------------------- publication projection ------
// Faithful copy of the projection `dsh-tool-skill` performs before it renders
// the catalog: `src/index.ts:226-230` reads `ctx.skills.snapshot(...)`, filters
// `isModelInvocable`, and `catalogSourceEntries` (:53-61) maps name + a
// 500-character-capped description; `renderCatalogEntries` (:339-341) renders
// one `- \`name\`: description` line per entry. Published entries are therefore a
// pure function of the snapshot we shape — nothing else feeds the catalog.
function catalogDescription(value, maxLength) {
  const normalized = value.replaceAll(/\s+/g, ' ').trim()
  return normalized.length <= maxLength ? normalized : `${normalized.slice(0, maxLength - 3)}...`
}
function catalogSourceEntries(skills, descriptionMaxLength) {
  return skills.map(skill => ({ name: skill.name, description: catalogDescription(skill.description ?? '', descriptionMaxLength) }))
}
function renderCatalogLine(entry) {
  return `- \`${entry.name}\`: ${entry.description}`
}
{
  const summaries = SKILLS.map(skill => ({ ...skill, invocation: { modelInvocable: true, userInvocable: true } }))
  const published = (level, described) => catalogSourceEntries(
    shapeSkills(summaries, level, described).filter(skill => skill.invocation.modelInvocable),
    500,
  )

  const full = published('full', [])
  assert.deepEqual(full.map(entry => entry.name), ['mma-story', 'mma-pyomo'])
  assert.ok(full.every(entry => entry.description.length > 0))
  ok('full level publishes every description')

  const entryLevel = published('entry', ['mma-story'])
  assert.deepEqual(entryLevel.map(entry => entry.name), ['mma-story', 'mma-pyomo'])
  assert.equal(entryLevel[0].description, 'novel toolbox')
  assert.equal(entryLevel[1].description, '')
  ok('entry level publishes every name and only the chosen descriptions')

  const namesOnly = published('names', ['mma-story'])
  assert.ok(namesOnly.every(entry => entry.description === ''))
  ok('names level publishes names without descriptions')

  assert.match(renderCatalogLine(entryLevel[1]), /^- `mma-pyomo`: $/)
  ok('a descriptionless entry still renders as a resolvable catalog line')
}

console.log(`\n${passed} checks passed`)
