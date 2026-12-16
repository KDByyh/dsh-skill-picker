/**
 * Registry-level plumbing for the skill picker, kept free of DSH imports so it
 * can be exercised with a plain fake registry.
 *
 * @module wrap
 */

import { canonicalCwd } from './cwd.mjs'
import { shapeSkills } from './shape.mjs'

const FULL = { level: 'full', described: [] }

/**
 * Replace `registry.snapshot` with a filtering wrapper.
 *
 * The wrapper asks `options.resolve` for the selection once per Session and the
 * resolver is what freezes it durably; this module itself stays stateless, so a
 * Host restart resumes each conversation from its own frozen selection instead
 * of re-reading the directory preference.
 *
 * The live call site is `dsh-tool-skill`'s
 * `ctx.skills.snapshot({ cwd, signal, scope: agent })`. `cwd` is top-level, and
 * `scope.session.header.cwd` is the same directory stored with the Session;
 * both are read so a caller that omits the option still keys its preference by
 * the right directory instead of falling back to one shared default.
 *
 * Fail-open: if resolving or shaping throws, the unshaped snapshot is returned,
 * which is stock behavior and never breaks a conversation. A resolver that
 * returns no usable selection is treated the same way.
 *
 * @param registry - object owning `snapshot(options)`; the method is replaced in place.
 * @param options - `resolve({ sessionId, cwd })` returns the frozen selection for a Session, `skipSubagents` decides whether a subagent Session gets an empty catalog.
 * @returns a disposer that restores the original method unless someone else replaced it first.
 */
export function installSnapshotFilter(registry, options) {
  const original = registry.snapshot
  if (typeof original !== 'function') throw new TypeError('registry.snapshot must be a function')

  const patched = async function patchedSnapshot(input = {}) {
    const snapshot = await original.call(this, input)
    const header = input?.scope?.session?.header
    try {
      if (options.skipSubagents === true && header?.origin === 'subagent') {
        return { ...snapshot, skills: [] }
      }
      const sessionId = header?.id
      if (typeof sessionId !== 'string') return snapshot
      const cwd = canonicalCwd(input?.cwd) ?? canonicalCwd(header?.cwd)
      const selection = await options.resolve({ sessionId, cwd })
      if (selection === null || typeof selection !== 'object' || typeof selection.level !== 'string') {
        return snapshot
      }
      return { ...snapshot, skills: shapeSkills(snapshot.skills, selection.level, selection.described) }
    } catch (error) {
      options.onWarn?.(`skill-picker: catalog left unshaped: ${String(error)}`)
      return snapshot
    }
  }

  registry.snapshot = patched

  return () => {
    if (registry.snapshot === patched) registry.snapshot = original
  }
}

export { FULL }
