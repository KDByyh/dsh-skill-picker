/**
 * End-to-end smoke test of the plugin against a fake Host: proves `apply()`
 * wires the snapshot filter, the authenticated HTTP route, the durable store,
 * and that only catalog publication freezes a Session.
 *
 *   node smoke.mjs
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'

import { apply, name } from './index.mjs'

let passed = 0
const ok = (label) => { passed += 1; console.log('  ok  ' + label) }

const stateFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'skill-picker-smoke-')), 'state.json')
const CWD = path.resolve('C:/work/smoke')
const skills = [
  { name: 'mma-story', description: 'x'.repeat(30), invocation: { modelInvocable: true, userInvocable: true } },
  { name: 'mma-pyomo', description: 'y'.repeat(30), invocation: { modelInvocable: true, userInvocable: true } },
]

const registry = {
  async list() { return skills },
  async snapshot() { return { skills, complete: true } },
  originalSnapshot: null,
}
registry.originalSnapshot = registry.snapshot

let registered
let routeDisposed = false
let rejectAdmission = false
const warnings = []
const disposers = []

const browser = {
  connection: {
    admit() {
      return rejectAdmission ? { rejection: 401 } : { peer: { principal: 'owner' } }
    },
  },
  webServer: {
    register(route) {
      registered = route
      return () => { routeDisposed = true }
    },
  },
  effect(factory) { disposers.push(factory()) },
}

const ctx = {
  skills: registry,
  logger: { warn: (message) => warnings.push(message) },
  get: (service) => (service === 'agents' ? { get: () => undefined } : undefined),
  effect(factory) { disposers.push(factory()) },
  inject(deps, callback) {
    assert.deepEqual(deps, ['webServer', 'connection'])
    callback(browser)
  },
}

const live = { level: 'entry', described: ['mma-story'], skipSubagents: true }
const config = {
  level: { get: () => live.level },
  described: { get: () => live.described },
  skipSubagents: { get: () => live.skipSubagents },
}

const { createPlugin } = await import('./index.mjs')
createPlugin({ stateFile })(ctx, config)
assert.equal(name, 'skill-picker')
assert.equal(typeof registered?.handler, 'function')
assert.equal(registered.path, '/dsh-skill-picker/state')
assert.equal(registered.kind, 'exact')
ok('apply() registers one exact route and one disposer chain')

/** Minimal IncomingMessage stand-in with an optional body. */
function request({ method = 'GET', url, headers = {}, body = '' }) {
  const stream = Readable.from(body.length > 0 ? [Buffer.from(body, 'utf8')] : [])
  stream.method = method
  stream.url = url
  stream.headers = headers
  return stream
}
/** Minimal ServerResponse stand-in that records the answer. */
function response() {
  return {
    status: undefined,
    headers: undefined,
    body: '',
    writeHead(status, headers) { this.status = status; this.headers = headers },
    end(chunk) { this.body = chunk ?? '' },
    headersSent: false,
  }
}
const stateUrl = (sessionId) => `/dsh-skill-picker/state?cwd=${encodeURIComponent(CWD)}${sessionId === undefined ? '' : `&sessionId=${sessionId}`}`
const readJson = (res) => JSON.parse(res.body)

// The picker reads state before any catalog exists.
{
  const res = response()
  await registered.handler(request({ url: stateUrl('s1') }), res)
  assert.equal(res.status, 200)
  const body = readJson(res)
  assert.deepEqual(body.skills.map(skill => skill.name), ['mma-story', 'mma-pyomo'])
  assert.deepEqual(body.preference, { level: 'entry', described: ['mma-story'] })
  assert.equal(body.locked, null)
  assert.equal(fs.existsSync(stateFile), false, 'a GET must not write durable state')
  ok('GET serves skills and preference without freezing or writing')

  // A request the Host refuses never reaches the route.
  rejectAdmission = true
  const denied = response()
  await registered.handler(request({ url: stateUrl('s1') }), denied)
  assert.equal(denied.status, 401)
  rejectAdmission = false
  ok('the Host admission rejection is answered before the route runs')
}

// Catalog publication is the only thing that freezes a Session.
{
  const built = await registry.snapshot({ cwd: CWD, scope: { session: { header: { id: 's1' } } } })
  assert.equal(built.skills[0].description.length, 30)
  assert.equal(built.skills[1].description, '')
  ok('the first catalog build shapes descriptions by the live preference')

  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'))
  assert.deepEqual(state.freezes.s1, { level: 'entry', described: ['mma-story'], cwd: CWD, frozenAt: state.freezes.s1.frozenAt })
  ok('the first catalog build froze the Session and persisted it')

  const res = response()
  await registered.handler(request({ url: stateUrl('s1') }), res)
  assert.deepEqual(readJson(res).locked, { level: 'entry', described: ['mma-story'] })
  ok('GET now reports the frozen selection as locked')
}

// A live preference change reaches new Sessions only.
{
  live.level = 'names'
  live.described = []

  const same = await registry.snapshot({ cwd: CWD, scope: { session: { header: { id: 's1' } } } })
  assert.equal(same.skills[0].description.length, 30, 'a published Session keeps its frozen selection')
  ok('a published Session keeps its selection after the preference changes')

  const fresh = await registry.snapshot({ cwd: CWD, scope: { session: { header: { id: 's2' } } } })
  assert.ok(fresh.skills.every(skill => skill.description === ''))
  ok('a new Session picks up the changed preference')

  const res = response()
  await registered.handler(request({
    method: 'PUT',
    url: stateUrl('s2'),
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ level: 'full', described: [] }),
  }), res)
  assert.equal(res.status, 200)
  const body = readJson(res)
  assert.deepEqual(body.preference, { level: 'full', described: [] })
  assert.equal(body.locked, null)
  const saved = JSON.parse(fs.readFileSync(stateFile, 'utf8'))
  assert.deepEqual(saved.preferences[CWD].level, 'full')
  ok('PUT moves the directory preference and reports no lock for the new Session')
}

// Subagent Sessions get no catalog at all.
{
  const empty = await registry.snapshot({ cwd: CWD, scope: { session: { header: { id: 'child', origin: 'subagent' } } } })
  assert.deepEqual(empty.skills, [])
  assert.equal(empty.complete, true)
  ok('a subagent Session receives an empty catalog')

  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'))
  assert.equal(state.freezes.child, undefined)
  ok('a subagent Session is not frozen')
}

// Disposal restores the registry and releases the route.
{
  for (const dispose of disposers) dispose()
  assert.equal(routeDisposed, true)
  const restored = await registry.snapshot({ cwd: CWD, scope: { session: { header: { id: 's3' } } } })
  assert.equal(restored.skills[0].description.length, 30, 'restored snapshot is unshaped')
  assert.equal(warnings.length, 0, `no warnings expected, got: ${warnings.join(' | ')}`)
  ok('disposal restores the registry and disposes the route')
}

console.log(`\n${passed} checks passed`)
