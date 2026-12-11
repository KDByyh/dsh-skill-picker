/**
 * Durable state for the skill picker, kept free of DSH imports so it can be
 * exercised with plain Node.
 *
 * Two independent records live in one JSON file:
 *
 * - `preferences`: for each working directory, the level and described set the
 *   picker shows and the next session in that directory starts with.
 * - `freezes`: per Session: the selection that Session's catalog was first
 *   built with. A freeze is written only when a catalog is actually built for
 *   the model, never when the picker UI merely reads state, because
 *   `dsh-tool-skill` appends a whole replacement catalog to durable history
 *   whenever the entry set changes: moving a live session's target mid
 *   conversation would charge the old catalog to every later turn until
 *   compaction.
 *
 * Retention is count-based only. A time-based sweep used to delete a freeze
 * after 30 days, which silently let an old conversation build a second
 * replacement catalog; a freeze is now kept until the count cap evicts the
 * oldest one. Directory preferences are kept under a separate, larger cap.
 *
 * @module store
 */

import fs from 'node:fs'
import path from 'node:path'
import { canonicalCwd } from './cwd.mjs'

/** On-disk shape version; a mismatched version starts from an empty state. */
export const STATE_VERSION = 1

/** Levels accepted by the picker. */
export const LEVELS = ['full', 'entry', 'names']

/** Oldest records are dropped only when these caps are exceeded. */
export const MAX_FREEZES = 1000
export const MAX_PREFERENCES = 500

const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const MAX_DESCRIBED = 300

/** Empty state used when the file is missing, unreadable, or from another version. */
export function emptyState() {
  return { version: STATE_VERSION, preferences: {}, freezes: {} }
}

/**
 * Return whether a value names a supported detail level.
 * @param value - candidate.
 * @returns whether it is one of {@link LEVELS}.
 */
export function isLevel(value) {
  return LEVELS.includes(value)
}

/**
 * Normalize one selection coming from a client or from storage.
 * @param value - candidate object.
 * @param fallback - selection to use when the candidate is unusable.
 * @returns a fresh `{ level, described }`, with unknown or malformed names dropped.
 */
export function normalizeSelection(value, fallback) {
  const level = isLevel(value?.level) ? value.level : fallback.level
  const source = Array.isArray(value?.described) ? value.described : fallback.described
  const seen = new Set()
  const described = []
  for (const name of source) {
    if (described.length >= MAX_DESCRIBED) break
    if (typeof name !== 'string' || !SKILL_NAME.test(name) || seen.has(name)) continue
    seen.add(name)
    described.push(name)
  }
  return { level, described }
}

/** Copy one selection so callers cannot mutate stored state through it. */
function copySelection(selection) {
  return { level: selection.level, described: [...selection.described] }
}

/** Copy a record's selection and optional metadata into a fresh object. */
function copyRecord(record, timestampKey) {
  return {
    level: record.level,
    described: [...record.described],
    ...(typeof record.cwd === 'string' ? { cwd: record.cwd } : {}),
    [timestampKey]: record[timestampKey],
  }
}

/**
 * Create the store bound to one file. Nothing is read or written until the
 * caller loads it, which keeps construction synchronous for plugin apply.
 * @param options - `file` (absolute path), `now` (clock, injectable for tests), `onWarn` (diagnostics sink).
 * @returns the store handle.
 */
export function createSkillStore(options) {
  const file = options.file
  if (typeof file !== 'string' || file.length === 0) throw new TypeError('skill store requires a file path')
  const now = options.now ?? (() => Date.now())
  const onWarn = options.onWarn ?? (() => {})

  let state = emptyState()
  let loadPromise
  let loaded = false
  /** Serializes writes so two flushes cannot interleave. */
  let queue = Promise.resolve()

  /** Drop the oldest records by count; no record disappears merely because it is old. */
  function prune() {
    const freezes = Object.entries(state.freezes)
      .filter(([, record]) => typeof record?.frozenAt === 'number')
      .sort((left, right) => right[1].frozenAt - left[1].frozenAt)
      .slice(0, MAX_FREEZES)
    state.freezes = Object.fromEntries(freezes)

    const preferences = Object.entries(state.preferences)
      .filter(([, record]) => typeof record?.updatedAt === 'number')
      .sort((left, right) => right[1].updatedAt - left[1].updatedAt)
      .slice(0, MAX_PREFERENCES)
    state.preferences = Object.fromEntries(preferences)
  }

  function adopt(candidate) {
    if (candidate === null || typeof candidate !== 'object') return emptyState()
    if (candidate.version !== STATE_VERSION) return emptyState()
    const next = emptyState()
    const preferences = candidate.preferences
    if (preferences !== null && typeof preferences === 'object') {
      for (const [rawCwd, record] of Object.entries(preferences)) {
        if (typeof rawCwd !== 'string' || rawCwd.length === 0) continue
        if (record === null || typeof record !== 'object') continue
        if (typeof record.updatedAt !== 'number') continue
        const cwd = canonicalCwd(rawCwd)
        if (cwd === undefined) continue
        const selection = normalizeSelection(record, { level: 'entry', described: [] })
        next.preferences[cwd] = { ...selection, updatedAt: record.updatedAt }
      }
    }
    const freezes = candidate.freezes
    if (freezes !== null && typeof freezes === 'object') {
      for (const [sessionId, record] of Object.entries(freezes)) {
        if (typeof sessionId !== 'string' || sessionId.length === 0) continue
        if (record === null || typeof record !== 'object') continue
        if (typeof record.frozenAt !== 'number') continue
        const selection = normalizeSelection(record, { level: 'entry', described: [] })
        const cwd = canonicalCwd(record.cwd)
        next.freezes[sessionId] = {
          ...selection,
          ...(cwd === undefined ? {} : { cwd }),
          frozenAt: record.frozenAt,
        }
      }
    }
    return next
  }

  function writeNow() {
    const snapshot = JSON.stringify(state, null, 2)
    const directory = path.dirname(file)
    return fs.promises.mkdir(directory, { recursive: true })
      .then(() => fs.promises.writeFile(`${file}.tmp`, snapshot, 'utf8'))
      .then(() => fs.promises.rename(`${file}.tmp`, file))
  }

  function schedule() {
    const next = queue.then(writeNow, writeNow)
    queue = next.catch((error) => {
      onWarn(`skill-picker: could not persist state to ${file}: ${String(error)}`)
      // Keep the queue usable after a failed write. The promise returned to the
      // caller still rejects, so the request can report the real outcome.
      return undefined
    })
    return next
  }

  const store = {
    get file() { return file },
    get loaded() { return loaded },

    /**
     * Read the state file once. A missing file, a foreign version, or malformed
     * JSON starts from an empty state instead of failing the plugin.
     * @returns whether an existing file was adopted.
     */
    load() {
      if (loadPromise !== undefined) return loadPromise
      loadPromise = (async () => {
        try {
          const text = await fs.promises.readFile(file, 'utf8')
          state = adopt(JSON.parse(text))
          prune()
          return true
        } catch (error) {
          if (error?.code !== 'ENOENT') onWarn(`skill-picker: ignoring unreadable state at ${file}: ${String(error)}`)
          state = emptyState()
          return false
        } finally {
          loaded = true
        }
      })()
      return loadPromise
    },

    /**
     * Read one directory's preference.
     * @param cwd - working directory key, as the Host reports it.
     * @param fallback - selection to return when the directory has no stored preference.
     * @returns the stored or fallback selection, copied.
     */
    preference(cwd, fallback) {
      const key = canonicalCwd(cwd)
      const record = key === undefined ? undefined : state.preferences[key]
      if (record === undefined) return copySelection(fallback)
      return { level: record.level, described: [...record.described] }
    },

    /**
     * Store one directory's preference.
     * @param cwd - working directory key.
     * @param selection - level and described names to remember.
     * @returns the stored selection, copied, or undefined for an unusable key.
     */
    setPreference(cwd, selection) {
      const key = canonicalCwd(cwd)
      if (key === undefined) return undefined
      const normalized = normalizeSelection(selection, { level: 'entry', described: [] })
      state.preferences[key] = { ...normalized, updatedAt: now() }
      prune()
      schedule()
      return copySelection(normalized)
    },

    /** Restore an in-memory preference after its scheduled write was rejected. */
    restorePreference(cwd, selection, updatedAt = now()) {
      const key = canonicalCwd(cwd)
      if (key === undefined) return
      const normalized = normalizeSelection(selection, { level: 'entry', described: [] })
      state.preferences[key] = { ...normalized, updatedAt }
      prune()
    },

    /**
     * Read the selection frozen for one Session.
     * @param sessionId - Session id from the agent header.
     * @returns the frozen selection, or undefined when this Session has not built a catalog yet.
     */
    frozen(sessionId) {
      const record = typeof sessionId === 'string' ? state.freezes[sessionId] : undefined
      if (record === undefined) return undefined
      return { level: record.level, described: [...record.described] }
    },

    /**
     * Freeze one Session's selection. The first freeze wins: a later call never
     * moves a conversation that already built its catalog.
     * @param sessionId - Session id from the agent header.
     * @param selection - selection the catalog is being built with.
     * @param cwd - working directory the selection came from, kept for diagnostics.
     * @returns the selection now frozen for that Session.
     */
    freeze(sessionId, selection, cwd) {
      const key = typeof sessionId === 'string' ? sessionId : ''
      if (key.length === 0) return copySelection(selection)
      const existing = state.freezes[key]
      if (existing !== undefined) return { level: existing.level, described: [...existing.described] }
      const normalized = normalizeSelection(selection, { level: 'entry', described: [] })
      const canonical = canonicalCwd(cwd)
      state.freezes[key] = {
        ...normalized,
        ...(canonical === undefined ? {} : { cwd: canonical }),
        frozenAt: now(),
      }
      prune()
      schedule()
      return copySelection(normalized)
    },

    /** Serialized durable write of the current state. */
    flush() {
      return schedule()
    },

    /** Wait for writes already scheduled, without scheduling another one. */
    whenSettled() {
      return queue
    },

    /** Snapshot of the raw state, for tests and diagnostics. */
    inspect() {
      return JSON.parse(JSON.stringify(state))
    },

    /** Diagnostic copy of one preference record, including its timestamp. */
    preferenceRecord(cwd) {
      const key = canonicalCwd(cwd)
      const record = key === undefined ? undefined : state.preferences[key]
      return record === undefined ? undefined : copyRecord(record, 'updatedAt')
    },

    /** Diagnostic copy of one freeze record, including its cwd and timestamp. */
    freezeRecord(sessionId) {
      const record = typeof sessionId === 'string' ? state.freezes[sessionId] : undefined
      return record === undefined ? undefined : copyRecord(record, 'frozenAt')
    },
  }

  return store
}
