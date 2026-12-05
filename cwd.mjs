/**
 * One canonical working-directory key for the picker.
 *
 * The HTTP route, the snapshot filter, and the durable store must agree on the
 * key or a preference saved from the panel silently misses the catalog that
 * publishes the same directory under another spelling. Windows makes that easy:
 * `C:/work/alpha/`, `c:\work\alpha`, and `C:\work\alpha\` are one directory.
 *
 * The key is still a real path, not a hash: it stays readable in state.json and
 * keeps the drive letter lowercase so a different drive-letter case cannot
 * create a second record. Path case below the drive is preserved because NTFS
 * can be configured case-sensitive.
 *
 * @module cwd
 */

import path from 'node:path'

/** Longest accepted working-directory string, in characters. */
export const MAX_CWD_LENGTH = 4096

/**
 * Normalize a working-directory value into the key shared by every component.
 * @param raw - path as reported by the Host, the browser, or the route query.
 * @returns the resolved absolute path without a trailing separator, or undefined when unusable.
 */
export function canonicalCwd(raw) {
  if (typeof raw !== 'string') return undefined
  const value = raw.trim()
  if (value.length === 0 || value.length > MAX_CWD_LENGTH) return undefined
  if (!path.isAbsolute(value)) return undefined

  let resolved = path.resolve(value)
  if (path.sep === '\\') {
    resolved = resolved.replaceAll('/', '\\')
    const drive = /^([A-Za-z]):(.*)$/.exec(resolved)
    if (drive !== null) resolved = `${drive[1].toLowerCase()}:${drive[2]}`
    if (!/^[a-z]:\\$/.test(resolved)) resolved = resolved.replace(/\\+$/, '')
  } else if (resolved.length > 1) {
    resolved = resolved.replace(/\/+$/, '')
  }
  return resolved.length === 0 ? undefined : resolved
}

export { canonicalCwd as normalizeCwd }
