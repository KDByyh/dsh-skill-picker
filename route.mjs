/**
 * The picker's HTTP surface, written as a pure request/response function so the
 * whole contract can be exercised without a Host.
 *
 * `GET  /dsh-skill-picker/state?cwd=...&sessionId=...`
 *   → `{ skills, preference, locked }`
 * `PUT  /dsh-skill-picker/state?cwd=...&sessionId=...` with `{ level, described }`
 *   → the same shape after the directory preference moved.
 *
 * `locked` is the selection the Session's catalog was frozen with, or `null`
 * while that Session has not built one. Reading state never freezes: only
 * `snapshot()` does, because only catalog publication costs durable history.
 *
 * @module route
 */

import path from 'node:path'
import { LEVELS, isLevel, normalizeSelection } from './store.mjs'

/** Exact pathname the route is registered for. */
export const ROUTE_PATH = '/dsh-skill-picker/state'

/** Body cap for a PUT; a selection is a few kilobytes at most. */
export const MAX_BODY_BYTES = 64 * 1024

const MAX_CWD_LENGTH = 4096
const MAX_SESSION_ID_LENGTH = 200

/**
 * Normalize a working-directory key.
 * @param raw - query value as received.
 * @returns the resolved absolute path without a trailing separator, or undefined when unusable.
 */
export function normalizeCwd(raw) {
  if (typeof raw !== 'string') return undefined
  const value = raw.trim()
  if (value.length === 0 || value.length > MAX_CWD_LENGTH) return undefined
  if (!path.isAbsolute(value)) return undefined
  const resolved = path.resolve(value)
  return resolved.length > 3 ? resolved.replace(/[\\/]+$/, '') : resolved
}

/**
 * Normalize a Session id.
 * @param raw - query value as received.
 * @returns the id, or undefined when absent or unusable.
 */
export function normalizeSessionId(raw) {
  if (typeof raw !== 'string') return undefined
  const value = raw.trim()
  if (value.length === 0 || value.length > MAX_SESSION_ID_LENGTH) return undefined
  return value
}

/** Build one JSON response description. */
function json(status, body, extraHeaders = {}) {
  return {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extraHeaders },
    body,
  }
}

/** Build the state response body from the store and the installed skills. */
async function stateBody({ store, listSkills, cwd, sessionId, defaultSelection }) {
  let skills
  try {
    skills = await listSkills(cwd, sessionId)
  } catch (error) {
    return json(500, { error: `skill list failed: ${error instanceof Error ? error.message : String(error)}` })
  }
  const rows = []
  for (const skill of Array.isArray(skills) ? skills : []) {
    if (skill === null || typeof skill !== 'object') continue
    if (typeof skill.name !== 'string' || skill.name.length === 0) continue
    rows.push({ name: skill.name, description: typeof skill.description === 'string' ? skill.description : '' })
  }
  const preference = store.preference(cwd, defaultSelection)
  const frozen = sessionId === undefined ? undefined : store.frozen(sessionId)
  return json(200, {
    skills: rows,
    preference,
    locked: frozen === undefined ? null : frozen,
  })
}

/**
 * Create the route handler.
 * @param options - `store` (durable state), `listSkills(cwd, sessionId)` (installed skills), `defaultSelection` (fallback for a directory with no stored preference).
 * @returns an object with the registered `path` and a `handle(request)` returning `{ status, headers, body }`.
 */
export function createStateRoute(options) {
  const { store, listSkills, defaultSelection } = options
  if (typeof store?.preference !== 'function') throw new TypeError('skill-picker route requires a store')
  if (typeof listSkills !== 'function') throw new TypeError('skill-picker route requires listSkills')

  /**
   * @param request - `{ method, url, headers, body }`; `body` is the raw request text for PUT.
   * @returns the response description.
   */
  async function handle(request) {
    const method = typeof request?.method === 'string' ? request.method.toUpperCase() : 'GET'
    const headers = request?.headers ?? {}

    let url
    try {
      url = new URL(typeof request?.url === 'string' ? request.url : ROUTE_PATH, 'http://127.0.0.1')
    } catch {
      return json(400, { error: 'malformed request target' })
    }
    if (url.pathname !== ROUTE_PATH) return json(404, { error: 'not found' })

    const cwd = normalizeCwd(url.searchParams.get('cwd'))
    if (cwd === undefined) return json(400, { error: 'cwd must be an absolute path' })
    const sessionId = normalizeSessionId(url.searchParams.get('sessionId'))

    if (method === 'GET') {
      return stateBody({ store, listSkills, cwd, sessionId, defaultSelection })
    }

    if (method !== 'PUT') {
      return json(405, { error: 'method not allowed' }, { allow: 'GET, PUT' })
    }

    const contentType = typeof headers['content-type'] === 'string' ? headers['content-type'].toLowerCase() : ''
    if (!contentType.includes('application/json')) {
      return json(415, { error: 'PUT requires application/json' })
    }
    const raw = typeof request.body === 'string' ? request.body : ''
    if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) return json(413, { error: 'selection body too large' })

    let patch
    try {
      patch = JSON.parse(raw)
    } catch {
      return json(400, { error: 'selection body must be JSON' })
    }
    if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) {
      return json(400, { error: 'selection body must be an object' })
    }
    if (!isLevel(patch.level)) {
      return json(400, { error: `level must be one of ${LEVELS.join(', ')}` })
    }
    if (patch.described !== undefined && !Array.isArray(patch.described)) {
      return json(400, { error: 'described must be an array of skill names' })
    }
    const selection = normalizeSelection(
      { level: patch.level, described: patch.described ?? [] },
      { level: patch.level, described: [] },
    )
    store.setPreference(cwd, selection)
    await store.flush()
    return stateBody({ store, listSkills, cwd, sessionId, defaultSelection })
  }

  return { path: ROUTE_PATH, handle }
}
