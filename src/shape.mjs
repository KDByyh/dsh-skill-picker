/**
 * Pure catalog-shaping logic for the skill picker.
 *
 * The DSH skill catalog costs tokens because it ships one full description per
 * installed skill. This module rewrites a registry snapshot's summaries so that
 * only the *detailed* set keeps its description; every other skill keeps its
 * name (so the model can still see it exists and the `skill` tool can still
 * load it) but loses the prose.
 *
 * Hiding a name would be cheaper, but this skill pack cross-references skills by
 * unprefixed name (`story-long-write` while the installed name is
 * `mma-story-long-write`), so a name that is not listed can never be reached by
 * the model again. Names stay; only descriptions are rationed.
 *
 * @module shape
 */

/** Detail levels, cheapest last. */
export const LEVELS = ['full', 'entry', 'names']

/**
 * Skills that keep a description at `entry` level: one entry point per working
 * area, so a vague request can still be routed without paying for all 76.
 */
export const DEFAULT_DESCRIBED = [
  'mma-contest-orchestrator',
  'mma-story',
  'office',
  'ppt-master',
  'dsh-doc',
  'mma-web-access',
  'humanizer',
  'video-notes',
  'grill-me',
  'diagnose-windows-sandbox-acl',
  'mma-skill-audit-cleanup',
  'mmz-workflow-orchestrator',
]

/**
 * Apply one detail level to a snapshot's summaries.
 * @param skills - invocation-neutral summaries from the registry.
 * @param level - `full` keeps everything, `entry` describes only the listed names, `names` describes none.
 * @param described - skill names that keep their description at `entry` level.
 * @returns a new array; summaries are not mutated.
 */
export function shapeSkills(skills, level, described) {
  if (!Array.isArray(skills)) return skills
  if (level === 'full') return skills
  const keep = level === 'names' ? new Set() : new Set(Array.isArray(described) ? described : [])
  return skills.map(skill => (keep.has(skill.name) ? skill : { ...skill, description: '' }))
}

/**
 * Approximate the catalog weight a level produces, in characters, for the
 * picker's live counter. Counts the rendered line framing plus the description.
 * @param skills - summaries that would be rendered.
 * @param level - detail level to estimate.
 * @param described - names that keep their description at `entry` level.
 * @returns total rendered characters.
 */
export function estimateCatalogChars(skills, level, described) {
  if (!Array.isArray(skills)) return 0
  const keep = level === 'full' || level === 'names'
    ? null
    : new Set(Array.isArray(described) ? described : [])
  let total = 0
  for (const skill of skills) {
    const name = typeof skill.name === 'string' ? skill.name : ''
    const described0 = level === 'full' || (keep !== null && keep.has(skill.name))
    total += name.length + 8
    if (described0 && typeof skill.description === 'string') total += skill.description.length
  }
  return total
}
