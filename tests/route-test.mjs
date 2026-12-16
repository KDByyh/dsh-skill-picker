/**
 * Unit tests for the durable store and the state route, plus the projection that
 * proves a shaped snapshot is what the published catalog carries.
 *
 *   node tests/route-test.mjs
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { createSkillStore, normalizeSelection } from '../src/store.mjs'
import { canonicalCwd } from '../src/cwd.mjs'
import { createStateRoute, normalizeCwd, ROUTE_PATH } from '../src/route.mjs'
import { shapeSkills } from '../src/shape.mjs'

let passed = 0
const ok = (label) => { passed += 1; console.log('  ok  ' + label) }
const tempFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'skill-picker-')), 'state.json')

const CWD = path.resolve('C:/work/alpha')
const alternateCwd = process.platform === 'win32' ? 'C:/work/alpha/' : CWD + '/./'
const lookupCwd = process.platform === 'win32' ? 'c:\\work\\alpha' : CWD
const OTHER_CWD = path.resolve('C:/work/beta')
const DEFAULTS = { level: 'entry', described: ['mma-story'] }
const SKILLS = [
  { name: 'mma-story', description: 'novel toolbox' },
  { name: 'mma-pyomo', description: 'optimization' },
]
/** A realistic clock: retention no longer prunes by time, but records still carry timestamps. */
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
  // The store used to prune freezes after 30 days. That silently let an old
  // conversation publish a second replacement catalog, so old records now stay.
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
  assert.equal(reloaded.frozen('stale').level, 'entry')
  ok('freezes older than 30 days are retained')
}

{
  // A state file written with another spelling is adopted under the canonical key.
  const file = tempFile()
  const store = createSkillStore({ file, now: clock })
  await store.load()
  store.setPreference(CWD, { level: 'names', described: [] })
  await store.flush()
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
  const oldKey = Object.keys(raw.preferences)[0]
  raw.preferences[alternateCwd] = raw.preferences[oldKey]
  delete raw.preferences[oldKey]
  raw.freezes.s1 = { level: 'entry', described: [], cwd: alternateCwd, frozenAt: FIXED_NOW }
  fs.writeFileSync(file, JSON.stringify(raw))
  const reopened = createSkillStore({ file, now: clock })
  await reopened.load()
  assert.deepEqual(reopened.preference(lookupCwd, DEFAULTS), { level: 'names', described: [] })
  assert.equal(reopened.freezeRecord('s1').cwd, canonicalCwd(CWD))
  ok('stored spellings are adopted under one canonical cwd key')
}

assert.deepEqual(normalizeSelection({ level: 'bogus' }, { level: 'entry', described: [] }), { level: 'entry', described: [] })
assert.equal(normalizeCwd('relative/path'), undefined)
assert.equal(normalizeCwd(''), undefined)
assert.equal(normalizeCwd(alternateCwd), canonicalCwd(CWD))
ok('input normalization rejects relative cwd and unknown levels')

// ---------------------------------------------------------------- route ----
{
  const store = createSkillStore({ file: tempFile() })
  await store.load()
  const route = createStateRoute({
    store,
    defaultSelection: () => DEFAULTS,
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
  const spy = createSkillStore({ file: tempFile() })
  await spy.load()
  const spyRoute = createStateRoute({ store: spy, defaultSelection: () => DEFAULTS, listSkills: async () => SKILLS })
  await spyRoute.handle({ method: 'GET', url: url({ sessionId: 's1' }), headers: {} })
  assert.equal(spy.frozen('s1'), undefined)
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
  assert.equal(store.frozen('s1'), undefined)
  ok('PUT stores the directory preference, reports no lock, and does not freeze')

  // A failed durable write returns an error and restores the last confirmed value.
  const failedStore = {
    preference: () => ({ level: 'entry', described: ['mma-story'] }),
    setPreference: () => ({ level: 'names', described: [] }),
    restorePreference: () => {},
    flush: async () => { throw new Error('disk full') },
    frozen: () => undefined,
  }
  const failedRoute = createStateRoute({
    store: failedStore,
    defaultSelection: () => DEFAULTS,
    listSkills: async () => SKILLS,
  })
  const failedPut = await failedRoute.handle({
    method: 'PUT', url: url({ sessionId: 's1' }), headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ level: 'names', described: [] }),
  })
  assert.equal(failedPut.status, 500)
  assert.deepEqual(failedPut.body.preference, DEFAULTS)
  ok('a failed preference write is reported and keeps the previous confirmation')

  // Saving can succeed even if the post-save skill refresh is temporarily down.
  let refreshFails = true
  const refreshStore = createSkillStore({ file: tempFile() })
  await refreshStore.load()
  const refreshRoute = createStateRoute({
    store: refreshStore,
    defaultSelection: () => DEFAULTS,
    listSkills: async () => { if (refreshFails) throw new Error('list unavailable'); return SKILLS },
  })
  const refreshPut = await refreshRoute.handle({
    method: 'PUT', url: url({ sessionId: 's1' }), headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ level: 'names', described: [] }),
  })
  assert.equal(refreshPut.status, 200)
  assert.equal(refreshPut.body.warning, 'skill list unavailable after save')
  assert.deepEqual(refreshPut.body.preference, { level: 'names', described: [] })
  refreshFails = false
  const refreshed = await refreshRoute.handle({ method: 'GET', url: url({ sessionId: 's1' }), headers: {} })
  assert.deepEqual(refreshed.body.preference, { level: 'names', described: [] })
  ok('a saved preference stays confirmed when the skill refresh fails')

  const other = await route.handle({ method: 'GET', url: url({ cwd: OTHER_CWD }), headers: {} })
  assert.deepEqual(other.body.preference, DEFAULTS)
  ok('another directory keeps its own preference')

  // A PUT after the Session was frozen edits the next Session, not the lock.
  store.freeze('s1', { level: 'entry', described: ['mma-pyomo'] }, CWD)
  const locked = await route.handle({ method: 'GET', url: url({ sessionId: 's1' }), headers: {} })
  assert.deepEqual(locked.body.locked, { level: 'entry', described: ['mma-pyomo'] })
  const unlocked = await route.handle({ method: 'GET', url: url({ sessionId: 's2' }), headers: {} })
  assert.equal(unlocked.body.locked, null)
  const editLocked = await route.handle({
    method: 'PUT',
    url: url({ sessionId: 's1' }),
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ level: 'full', described: [] }),
  })
  assert.equal(editLocked.status, 200)
  assert.deepEqual(editLocked.body.preference, { level: 'full', described: [] })
  assert.deepEqual(editLocked.body.locked, { level: 'entry', described: ['mma-pyomo'] })
  ok('locked reports exactly the frozen Session selection and PUT leaves it alone')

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
  const badMethodNoCwd = await route.handle({ method: 'DELETE', url: ROUTE_PATH, headers: {} })
  assert.equal(badMethodNoCwd.status, 405)
  const noCwd = await route.handle({ method: 'GET', url: ROUTE_PATH, headers: {} })
  assert.equal(noCwd.status, 400)
  const relative = await route.handle({ method: 'GET', url: `${ROUTE_PATH}?cwd=relative`, headers: {} })
  assert.equal(relative.status, 400)
  ok('route rejects bad level, JSON, content type, method (before cwd), and cwd')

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

// The fallback is read on every request, so a Config edit is visible without a restart.
{
  let fallback = DEFAULTS
  const store = createSkillStore({ file: tempFile() })
  await store.load()
  const route = createStateRoute({
    store,
    defaultSelection: () => fallback,
    listSkills: async () => SKILLS,
  })
  const first = await route.handle({ method: 'GET', url: url(), headers: {} })
  assert.deepEqual(first.body.preference, DEFAULTS)
  fallback = { level: 'names', described: ['mma-pyomo'] }
  const second = await route.handle({ method: 'GET', url: url(), headers: {} })
  assert.deepEqual(second.body.preference, fallback)
  ok('defaultSelection is evaluated per request')
}

// A cold-start GET must wait for state.json instead of answering from defaults.
{
  const file = tempFile()
  const seed = createSkillStore({ file, now: clock })
  await seed.load()
  seed.setPreference(CWD, { level: 'names', described: [] })
  await seed.flush()

  const store = createSkillStore({ file, now: clock })
  const ready = store.load()
  const route = createStateRoute({
    store,
    ready,
    defaultSelection: () => DEFAULTS,
    listSkills: async () => SKILLS,
  })
  // Do not await `ready` first: the route itself must.
  const response = await route.handle({ method: 'GET', url: url(), headers: {} })
  assert.deepEqual(response.body.preference, { level: 'names', described: [] })
  ok('the route waits for the store load before reading state')
}

// One canonical key for the route and the store.
{
  const store = createSkillStore({ file: tempFile() })
  await store.load()
  const route = createStateRoute({
    store,
    defaultSelection: () => DEFAULTS,
    listSkills: async () => SKILLS,
  })
  const put = await route.handle({
    method: 'PUT',
    url: url({ cwd: alternateCwd }),
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ level: 'names', described: [] }),
  })
  assert.equal(put.status, 200)
  const get = await route.handle({ method: 'GET', url: url({ cwd: lookupCwd }), headers: {} })
  assert.deepEqual(get.body.preference, { level: 'names', described: [] })
  assert.deepEqual(store.preference(CWD, DEFAULTS), { level: 'names', described: [] })
  ok('route and store share one cwd key across slash, case, and trailing-separator spellings')
}

// --------------------------------------------- publication projection ------
// Faithful copy of the projection `dsh-tool-skill` performs before it renders
// the catalog: `src/index.ts:226-230` reads `ctx.skills.snapshot(...)`, filters
// `isModelInvocable`, and `catalogSourceEntries` (:53-61) maps name + a
// 500-character-capped description; `renderCatalogEntries` (:339-341) renders
// one `- \`name\`: description` line per entry. Published entries are therefore a
// pure function of the snapshot we shape, nothing else feeds the catalog.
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
