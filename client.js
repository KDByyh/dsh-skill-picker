/**
 * GENERATED FILE — do not edit.
 *
 * Source: client-entry.mjs (the canonical implementation).
 * Regenerate: node scripts/build-client.mjs
 */
window.__ModuleLoader__.load({
  id: "dsh-skill-picker",
  factory(require) {
    const React = require('react')
    let ReactDOM
    try { ReactDOM = require('react-dom') } catch { ReactDOM = undefined }

/**
 * Skill-picker chip: the browser half of `dsh-skill-picker`.
 *
 * One compact control in the composer tool row (`conversation.input.left`) that
 * shows how many skills keep a description in this Session's catalog and opens
 * a popover to change the detail level and the described set.
 *
 * State lives on the host and is reached through the plugin's own HTTP route,
 * so this module never touches plugin Config and needs no generated Remote:
 *
 *   GET /dsh-skill-picker/state?cwd=<path>&sessionId=<id>
 *     -> { skills: [{ name, description }], preference: { level, described },
 *          locked: null | { level, described }, warning?: string }
 *   PUT  same URL, body { level, described } -> the same shape
 *
 * `locked` is the preference frozen when the Session built its first catalog:
 * `dsh-tool-skill` appends a whole replacement catalog whenever the entry set
 * changes, so a change made after that point only reaches the next Session in
 * the same directory. The chip keeps showing the locked selection for the live
 * conversation and labels edits as applying to new Sessions.
 *
 * This file is the canonical source. `client.js` is generated from it by
 * `scripts/build-client.mjs`: the browser module system only loads
 * `window.__ModuleLoader__.load({ id, factory })` scripts, so the build wraps
 * this body instead of importing it.
 *
 * @module client-entry
 */

/** Composer tool-row slot owned by `dsh-client-ui-conversation`. */
const SLOT = 'conversation.input.left'

/** Stable cell id inside that list slot. */
const ENTRY_ID = 'skill-picker'

/** Host route prefix served by this plugin's Host half. */
const ROUTE = '/dsh-skill-picker/state'

/** Detail levels, cheapest last. */
const LEVELS = ['full', 'entry', 'names']

/** Chip and popover copy, one place because the UI has no locale resource. */
const TEXT = {
  chip: '技能',
  title: '技能目录',
  subtitle: '只改描述，名字一条不删',
  noDisable: '取消勾选不会禁用技能：仍可输入 /技能名，或让模型用 skill 工具显式加载。',
  levels: {
    full: { label: '全量', hint: '每条都带描述，等同原生行为' },
    entry: { label: '仅入口', hint: '只有勾选的技能带描述' },
    names: { label: '仅名字', hint: '全部只留名字，最省' },
  },
  described: '带描述',
  noDescription: '无描述',
  originalName: '原名',
  summaryLabel: '中文摘要',
  originalLabel: '原描述',
  unverifiedLabel: '未核对的中文说明',
  staleLabel: '来源已变化，待复核的中文说明',
  pendingNote: '本机没有对应的 SKILL.md，中文说明待补充。',
  noDetails: '暂无技能说明。',
  detailsLabel: '技能详情',
  search: '筛选技能',
  loading: '正在读取技能目录…',
  listEmpty: '当前会话没有可列出的技能。',
  empty: '没有匹配的技能。',
  saving: '保存中…',
  retry: '重试',
  close: '关闭',
  locked: '本会话已锁定',
  lockedDetail: '当前会话的目录已经按锁定时的选择生成。下面的设置只影响此目录新建的会话。',
  currentSession: '当前会话',
  newSessions: '此目录的新会话',
  lockedCount: '本会话已锁定',
  newSessionCount: '新会话将使用',
  pendingSave: '保存中，等待保存后再发送。',
  saveConfirmed: '当前会话尚未锁定时，保存后的设置会用于生成目录。',
  listRefreshFailed: '设置已保存，但技能清单暂时读取失败。',
  editHint: '勾选只在「仅入口」档生效；切到其他档位不会清空已勾选项。',
  systemSwitch: '显示底层优化技能',
  extensionGroup: '扩展功能',
  systemGroup: '底层优化',
  systemOnly: '仅底层优化有匹配项，开启上方开关查看。',
  extensionEmpty: '扩展功能没有匹配项。',
  systemEmpty: '底层优化没有匹配项。',
  cwdMissing: '还没取到当前会话的工作目录，无法读取或保存这个目录的选择。',
  loadFailed: '读取失败',
  saveFailed: '保存失败',
  notSaved: '未保存',
  chars: '字符',
  tokens: 'tok',
}

/**
 * Panel styling. The build script neither transpiles JSX nor resolves CSS
 * imports, so the stylesheet is a module string mounted with the panel itself
 * and every class is namespaced under `.dsh-sp`.
 */
const PANEL_CSS = `
.dsh-sp {
  --sp-layer: var(--dsw-alias-bg-layer-1);
  --sp-raised: var(--dsw-alias-bg-layer-2);
  --sp-line: var(--dsw-alias-border-l1);
  --sp-line-strong: var(--dsw-alias-border-l2);
  --sp-text: var(--dsw-alias-label-primary);
  --sp-muted: var(--dsw-alias-label-secondary);
  --sp-brand: var(--dsw-alias-brand-primary);
  position: fixed;
  z-index: 80;
  box-sizing: border-box;
  min-width: 240px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  overflow: hidden;
  background: var(--dsw-alias-bg-overlay);
  color: var(--sp-text);
  border: 1px solid var(--sp-line);
  border-radius: 16px;
  box-shadow: 0 8px 26px color-mix(in srgb, var(--dsw-alias-bg-base) 30%, transparent);
  font-size: 13px;
  line-height: 1.45;
}
.dsh-sp :where(h2, p, ul) { margin: 0; }
.dsh-sp :where(button, input) { font: inherit; }
.dsh-sp .sp-head, .dsh-sp .sp-foot, .dsh-sp .sp-controls { flex: none; }
.dsh-sp .sp-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
.dsh-sp h2 { font-size: 17px; font-weight: 650; }
.dsh-sp .sp-hint { color: var(--sp-muted); font-size: 12px; }
.dsh-sp .sp-body { display: flex; flex-direction: column; flex: 1 1 auto; gap: 8px; min-height: 0; }
.dsh-sp .sp-controls { display: flex; flex-direction: column; gap: 6px; }
.dsh-sp .sp-alert {
  --sp-state: var(--dsw-alias-state-idle-primary);
  padding: 7px 9px;
  border-inline-start: 2px solid var(--sp-state);
  border-radius: 8px;
  background: var(--sp-layer);
  background: color-mix(in srgb, var(--sp-state) 10%, transparent);
  font-size: 12px;
}
.dsh-sp .sp-alert[data-tone='warn'] { --sp-state: var(--dsw-alias-state-warn-primary); }
.dsh-sp .sp-segments { display: flex; gap: 4px; padding: 3px; border: 1px solid var(--sp-line); border-radius: 10px; background: var(--sp-layer); }
.dsh-sp .sp-segment { position: relative; flex: 1 1 0; min-width: 0; }
.dsh-sp .sp-segment input { position: absolute; width: 1px; height: 1px; margin: 0; clip-path: inset(50%); }
.dsh-sp .sp-segment span { display: block; padding: 7px 2px; border-radius: 7px; text-align: center; white-space: nowrap; color: var(--sp-muted); cursor: pointer; }
.dsh-sp .sp-segment input:checked + span { background: var(--sp-raised); box-shadow: inset 0 0 0 1px var(--sp-line-strong); color: var(--sp-text); font-weight: 600; }
.dsh-sp .sp-segment input:disabled + span { opacity: .65; cursor: default; }
.dsh-sp .sp-segment input:focus-visible + span,
.dsh-sp :is(.sp-action, .sp-check, .sp-list):focus-visible { outline: 2px solid var(--sp-brand); outline-offset: 1px; }
.dsh-sp .sp-search { box-sizing: border-box; width: 100%; min-height: 36px; padding: 7px 11px; border: 1px solid var(--sp-line); border-radius: 9px; background: var(--sp-layer); color: var(--sp-text); }
.dsh-sp .sp-search::placeholder { color: var(--sp-muted); }
.dsh-sp .sp-search:focus { border-color: var(--sp-brand); outline: 2px solid color-mix(in srgb, var(--sp-brand) 25%, transparent); outline-offset: 1px; }
.dsh-sp .sp-list { flex: 1 1 auto; min-height: 0; padding: 4px; list-style: none; background: var(--sp-layer); border: 1px solid var(--sp-line); border-radius: 11px; }
.dsh-sp .sp-list,
.dsh-sp[data-compact='true'] .sp-body { overflow-y: auto; overscroll-behavior-y: contain; scrollbar-width: thin; scrollbar-color: var(--sp-line-strong) transparent; }
.dsh-sp[data-compact='true'] { gap: 8px; padding: 10px; }
.dsh-sp[data-compact='true'] .sp-body { padding: 3px; }
.dsh-sp[data-compact='true'] .sp-list { flex: none; overflow: visible; }
.dsh-sp .sp-check { flex: none; width: 16px; height: 16px; margin: 0; accent-color: var(--sp-brand); cursor: pointer; }
.dsh-sp .sp-item + .sp-item { border-block-start: 1px solid var(--sp-line); }
.dsh-sp .sp-item-bar { display: flex; align-items: stretch; min-width: 0; }
.dsh-sp .sp-item-bar:hover { background: var(--sp-raised); }
.dsh-sp .sp-item-select { display: flex; flex: 0 0 34px; align-items: center; justify-content: center; min-height: 38px; cursor: pointer; }
.dsh-sp .sp-item-select .sp-check { margin: 0; }
.dsh-sp .sp-item-select:focus-within { outline: 2px solid var(--sp-brand); outline-offset: -2px; border-radius: 6px; }
.dsh-sp .sp-item-toggle { display: flex; flex: 1 1 auto; align-items: center; gap: 7px; min-width: 0; min-height: 38px; padding: 4px 9px; border: 0; border-radius: 6px; background: transparent; color: var(--sp-text); text-align: start; cursor: pointer; }
.dsh-sp .sp-item-toggle:focus-visible { outline: 2px solid var(--sp-brand); outline-offset: -2px; }
.dsh-sp .sp-item-name { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-sp .sp-item-original { color: var(--sp-muted); font-size: 11px; }
.dsh-sp .sp-item-pill { flex: none; padding: 2px 6px; border-radius: 999px; background: var(--sp-raised); color: var(--sp-muted); font-size: 11px; white-space: nowrap; }
.dsh-sp .sp-item-pill[data-described='true'] { background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 12%, var(--sp-layer)); color: var(--sp-text); }
.dsh-sp .sp-item-chevron { box-sizing: border-box; flex: 0 0 7px; height: 7px; margin-inline: 2px; border: solid var(--sp-muted); border-width: 0 1.5px 1.5px 0; transform: rotate(45deg); transition: transform 160ms ease; }
.dsh-sp .sp-item-toggle[aria-expanded='true'] .sp-item-chevron { transform: rotate(225deg); }
.dsh-sp .sp-item-fold { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 180ms ease; }
.dsh-sp .sp-item-fold[data-open='true'] { grid-template-rows: 1fr; }
.dsh-sp .sp-item-clip { min-height: 0; min-width: 0; overflow: hidden; }
.dsh-sp .sp-item-details { padding: 2px 10px 11px 12px; color: var(--sp-muted); font-size: 12px; line-height: 1.6; overflow-wrap: anywhere; }
.dsh-sp .sp-item-details p { margin: 3px 0 0; white-space: pre-wrap; }
.dsh-sp .sp-item-details code { font: 11px ui-monospace, monospace; color: var(--sp-text); }
.dsh-sp .sp-detail-label { color: var(--sp-text); font-weight: 600; }
.dsh-sp .sp-empty { padding: 10px; }
.dsh-sp .sp-action { flex: none; min-height: 28px; padding-inline: 8px; border: 0; border-radius: 6px; background: transparent; color: var(--sp-text); cursor: pointer; }
.dsh-sp .sp-action:hover { background: var(--sp-raised); }
.dsh-sp .sp-foot { padding-top: 8px; border-top: 1px solid var(--sp-line); font-size: 12px; }
.dsh-sp .sp-feedback { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.dsh-sp .sp-error { color: var(--dsw-alias-state-error-primary); }
.dsh-sp .sp-stats { text-align: end; color: var(--sp-muted); font-variant-numeric: tabular-nums; }
.dsh-sp .sp-system-control { display: flex; flex-direction: column; gap: 3px; }
.dsh-sp .sp-system-switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 36px;
  padding: 5px 8px;
  border: 1px solid var(--sp-line);
  border-radius: 8px;
  background: var(--sp-layer);
  color: var(--sp-text);
  text-align: start;
  cursor: pointer;
}
.dsh-sp .sp-system-switch:focus-visible { outline: 2px solid var(--sp-brand); outline-offset: 2px; }
.dsh-sp .sp-switch-track {
  position: relative;
  box-sizing: border-box;
  flex: 0 0 34px;
  height: 20px;
  border: 1px solid var(--sp-line-strong);
  border-radius: 999px;
  background: var(--sp-raised);
}
.dsh-sp .sp-switch-track::after {
  content: '';
  position: absolute;
  inset-block-start: 3px;
  inset-inline-start: 3px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--sp-text);
  transition: inset-inline-start 140ms ease;
}
.dsh-sp .sp-system-switch[aria-checked='true'] .sp-switch-track {
  background: color-mix(in srgb, var(--sp-brand) 32%, var(--sp-layer));
  border-color: var(--sp-brand);
}
.dsh-sp .sp-system-switch[aria-checked='true'] .sp-switch-track::after { inset-inline-start: 17px; }
.dsh-sp .sp-system-fold { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 160ms ease; }
.dsh-sp .sp-system-fold[data-open='true'] { grid-template-rows: 1fr; }
.dsh-sp .sp-fold-inner { min-height: 0; overflow: hidden; }
.dsh-sp .sp-group-title { margin: 0; padding: 6px 7px 4px; color: var(--sp-muted); font-size: 12px; }
.dsh-sp .sp-group-rows { margin: 0; padding: 0; list-style: none; }
.dsh-sp .sp-toolbar { display: flex; flex-wrap: wrap; align-items: stretch; gap: 8px; }
.dsh-sp .sp-toolbar .sp-segments { flex: 1 1 auto; min-width: 0; }
.dsh-sp .sp-toolbar .sp-search { flex: 1 1 160px; min-width: 160px; }
@media (prefers-reduced-motion: reduce) {
  .dsh-sp .sp-system-fold, .dsh-sp .sp-item-fold, .dsh-sp .sp-item-chevron, .dsh-sp .sp-switch-track::after { transition: none; }
}
@media (pointer: coarse) {
  .dsh-sp .sp-item-select, .dsh-sp .sp-item-toggle { min-height: 44px; }
  .dsh-sp .sp-item-select { flex-basis: 44px; }
}
@media (forced-colors: active) {
  .dsh-sp .sp-switch-track::after { box-sizing: border-box; border: 2px solid currentColor; }
}
`

/**
 * Build the state URL from the page origin plus optional query values.
 * @param base - absolute page URL; `globalThis.document.baseURI` when omitted.
 * @param cwd - working directory of the Session, when the client knows it.
 * @param sessionId - Session whose frozen preference should be reported.
 * @returns an absolute URL string.
 */
function stateUrl(base, cwd, sessionId) {
  const origin = typeof base === 'string' && base !== '' ? base : 'http://localhost/'
  const url = new URL(ROUTE, origin)
  if (typeof cwd === 'string' && cwd !== '') url.searchParams.set('cwd', cwd)
  if (typeof sessionId === 'string' && sessionId !== '') url.searchParams.set('sessionId', sessionId)
  return url.toString()
}

/**
 * Validate one state payload. Unknown fields are dropped and invalid values
 * fall back to the cheap defaults rather than failing the whole chip.
 * @param raw - decoded JSON from the Host.
 * @returns `{ skills, preference, locked }` with normalized members.
 */
function normalizeState(raw) {
  if (raw === null || typeof raw !== 'object') throw new Error('skill-picker: state is not an object')
  const skills = Array.isArray(raw.skills)
    ? raw.skills
      .filter(skill => skill !== null && typeof skill === 'object' && typeof skill.name === 'string')
      .map(skill => ({
        name: skill.name,
        description: typeof skill.description === 'string' ? skill.description : '',
      }))
    : []
  return {
    skills,
    preference: normalizePreference(raw.preference),
    locked: raw.locked === null || raw.locked === undefined ? null : normalizePreference(raw.locked),
    warning: typeof raw.warning === 'string' ? raw.warning : null,
  }
}

/** Normalize one `{ level, described }` pair. */
function normalizePreference(value) {
  const source = value !== null && typeof value === 'object' ? value : {}
  const level = LEVELS.includes(source.level) ? source.level : 'entry'
  const described = Array.isArray(source.described)
    ? [...new Set(source.described.filter(name => typeof name === 'string'))]
    : []
  return { level, described }
}

/**
 * Add or remove one name from the described set.
 * @param described - current names.
 * @param name - skill to toggle.
 * @param on - whether the skill should keep its description.
 * @returns a new sorted array.
 */
function setDescribed(described, name, on) {
  const next = new Set(Array.isArray(described) ? described : [])
  if (on) next.add(name)
  else next.delete(name)
  return [...next].sort()
}

/**
 * The selection the live Session's catalog actually used, when it is locked.
 * @param preference - directory preference being edited.
 * @param locked - frozen Session selection, or null.
 * @returns the locked selection when present, otherwise the edited preference.
 */
function effectiveSelection(preference, locked) {
  return locked === null || locked === undefined ? preference : locked
}

/**
 * Count skills that really keep a description under one selection. A name in
 * the described set is not enough: the skill must still exist and carry a
 * non-empty original description.
 * @param skills - skills the Host reported.
 * @param selection - level and described names.
 * @returns number of described skills.
 */
function describedCount(skills, selection) {
  const rows = Array.isArray(skills) ? skills : []
  if (selection?.level === 'names') return 0
  if (selection?.level === 'full') return rows.filter(skill => skill.description !== '').length
  const keep = new Set(Array.isArray(selection?.described) ? selection.described : [])
  return rows.filter(skill => skill.description !== '' && keep.has(skill.name)).length
}

/**
 * Prefixes that mark a whole namespace as low-level. Deliberately empty: names
 * such as `dsh-doc` are user-facing despite the prefix, and the ACL diagnostic
 * has none, so exact groups in the dictionary decide, not the name.
 */
const SYSTEM_PREFIXES = []

/** Case- and width-insensitive search key. */
function searchKey(value) {
  return value.normalize('NFKC').toLowerCase().trim()
}

/**
 * Decide what the expanded row shows. The provenance status decides the order,
 * because a rewritten Chinese text must not read as a translation:
 *
 *   verified  the reviewed translation stands alone;
 *   inferred  the original description comes first, the rewrite is labelled
 *             as unchecked;
 *   stale     same, labelled as needing a second look;
 *   missing   no local document was found, so the row says so instead of
 *             guessing a purpose from the name.
 *
 * A missing status counts as `verified`: rows without a dictionary entry never
 * reach this function with a translation in the first place.
 *
 * Display only: these blocks never replace the description the model sees.
 *
 * @param row - `{ description, descriptionZh, summaryZh, status }` for one skill.
 * @returns an array of `{ kind, label?, text, zh }` paragraphs, never empty.
 */
function skillDetails({ description, descriptionZh, summaryZh, status } = {}) {
  const text = value => (typeof value === 'string' ? value.trim() : '')
  const state = ['verified', 'inferred', 'missing', 'stale'].includes(status) ? status : 'verified'
  const translation = text(descriptionZh)
  const summary = text(summaryZh)
  const original = text(description)
  if (state === 'verified' && translation !== '') {
    return [{ kind: 'translation', text: translation, zh: true }]
  }
  const blocks = []
  if (original !== '') blocks.push({ kind: 'original', label: TEXT.originalLabel, text: original, zh: false })
  if (state === 'inferred' || state === 'stale') {
    const rewritten = translation !== '' ? translation : summary
    if (rewritten !== '') {
      blocks.push({
        kind: 'unverified',
        label: state === 'stale' ? TEXT.staleLabel : TEXT.unverifiedLabel,
        text: rewritten,
        zh: true,
      })
    }
  } else if (state === 'missing') {
    blocks.push({ kind: 'pending', text: TEXT.pendingNote, zh: true })
  } else if (summary !== '') {
    blocks.push({ kind: 'summary', label: TEXT.summaryLabel, text: summary, zh: true })
  }
  if (blocks.length === 0) blocks.push({ kind: 'empty', text: TEXT.noDetails, zh: false })
  return blocks
}

/**
 * Split skills into the always-visible extension group and the foldable
 * low-level group, filtered by one query.
 *
 * A dictionary entry's exact `group` wins; the prefix list is the fallback; an
 * unknown skill is user-facing. Rows keep the original `skill`, so selection,
 * saving and counting never depend on the display dictionary.
 *
 * @param skills - `{ name, description }` rows from the Host.
 * @param query - raw search text; matches name, description, title, summary, translation and aliases.
 * @param dictionary - `skills-zh.json` content, keyed by exact skill name.
 * @param prefixes - low-level namespace prefixes, tried only without an exact group.
 * @returns `{ extension, system, systemTotal, searching }`.
 */
function findSkillGroups(skills, query, dictionary = {}, prefixes = SYSTEM_PREFIXES) {
  const dict = dictionary !== null && typeof dictionary === 'object' ? dictionary : {}
  const rows = Array.isArray(skills) ? skills : []
  const prefixList = Array.isArray(prefixes) ? prefixes : []
  const needle = searchKey(typeof query === 'string' ? query : '')
  const extension = []
  const system = []
  let systemTotal = 0
  for (const skill of rows) {
    const meta = Object.hasOwn(dict, skill.name) ? dict[skill.name] : {}
    const group = meta?.group === 'extension' || meta?.group === 'system'
      ? meta.group
      : prefixList.some(prefix => typeof prefix === 'string' && prefix !== '' && skill.name.startsWith(prefix))
        ? 'system'
        : 'extension'
    if (group === 'system') systemTotal += 1
    const fields = [skill.name, skill.description, meta?.titleZh, meta?.summaryZh, meta?.descriptionZh, ...(Array.isArray(meta?.aliases) ? meta.aliases : [])]
    if (needle !== '' && !fields.some(value => typeof value === 'string' && searchKey(value).includes(needle))) continue
    const row = { skill, titleZh: meta?.titleZh, summaryZh: meta?.summaryZh, descriptionZh: meta?.descriptionZh, status: meta?.status }
    ;(group === 'system' ? system : extension).push(row)
  }
  return { extension, system, systemTotal, searching: needle !== '' }
}

/**
 * Approximate rendered catalog size in characters for one level, matching the
 * catalog's `- \`name\`: description` line framing. Used by the chip's footer.
 * @param skills - skills the Host reported.
 * @param level - detail level.
 * @param described - names that keep a description at `entry` level.
 * @returns total characters.
 */
function estimateChars(skills, level, described) {
  const keep = level === 'full' ? null : new Set(level === 'names' ? [] : (described ?? []))
  let total = 0
  for (const skill of skills ?? []) {
    total += skill.name.length + 8
    if (keep === null || keep.has(skill.name)) total += skill.description.length
  }
  return total
}

/** Token estimate that matches the plugin README's mixed CJK/ASCII heuristic. */
function estimateTokens(chars) {
  return Math.round(chars / 2.3)
}

/**
 * Build the chip component.
 * @param React - the page's React (from the browser module table).
 * @param runtime - injection seam: `fetch`, `createPortal`, `getDocument`, `getWindow`.
 * @returns a React component receiving the Slot's standard Session props.
 */
function createChip(React, runtime = {}) {
  const h = React.createElement
  const fetchImpl = runtime.fetch ?? ((input, init) => globalThis.fetch(input, init))
  const createPortal = runtime.createPortal ?? ((node) => node)
  const getDocument = runtime.getDocument ?? (() => (typeof document === 'undefined' ? undefined : document))
  const getWindow = runtime.getWindow ?? (() => (typeof window === 'undefined' ? undefined : window))
  // Display-only dictionary embedded at build time; empty when the Host or a
  // test calls `createChip` without one, which falls back to raw names.
  const SKILLS_ZH = runtime.skillsZh ?? {}
  // The test double only carries `createElement`; `memo` is an optimization.
  const memo = typeof React.memo === 'function' ? React.memo : component => component

  /**
   * One compact row: a checkbox cell that only selects, a disclosure button that
   * only expands, and the details region between them.
   *
   * The open flag lives here, so saving a preference or switching levels keeps
   * the row open. Unmounting (a new query, a closed panel) resets it, which is
   * also what makes "rows start collapsed" true after every reopen.
   */
  const SkillItem = memo(function SkillItem(props) {
    const { name, titleZh, summaryZh, descriptionZh, description, status, editable, checked, describedHere, onToggle } = props
    const [expanded, setExpanded] = React.useState(false)
    const generated = React.useId ? React.useId() : null
    const detailsId = generated === null ? `sp-details-${name}` : `${generated}-details`
    // A short name guessed for a skill that has no local document is not shown
    // as its title; the original name stands alone until the entry is sourced.
    const title = status === 'missing' ? undefined : titleZh
    const displayName = title ? `${title} (${name})` : name
    const blocks = skillDetails({ description, descriptionZh, summaryZh, status })
    return h('li', { className: 'sp-item' },
      h('div', { className: 'sp-item-bar' },
        editable && h('label', { className: 'sp-item-select' },
          h('input', {
            type: 'checkbox',
            className: 'sp-check',
            checked,
            'aria-label': `为 ${displayName} 保留描述`,
            onChange: event => onToggle(name, event.currentTarget.checked),
          }),
        ),
        h('button', {
          type: 'button',
          className: 'sp-item-toggle',
          'aria-label': `${displayName}，${describedHere ? TEXT.described : TEXT.noDescription}，${TEXT.detailsLabel}`,
          'aria-expanded': expanded,
          'aria-controls': detailsId,
          onClick: () => setExpanded(value => !value),
        },
          h('span', { className: 'sp-item-name', title: displayName },
            title || name,
            title ? h('span', { className: 'sp-item-original' }, ` (${name})`) : null,
          ),
          h('span', { className: 'sp-item-pill', 'data-described': describedHere },
            describedHere ? TEXT.described : TEXT.noDescription,
          ),
          h('span', { className: 'sp-item-chevron', 'aria-hidden': true }),
        ),
      ),
      h('div', {
        id: detailsId,
        className: 'sp-item-fold',
        'data-open': expanded,
        'aria-hidden': !expanded,
        ref: node => { if (node) node.inert = !expanded },
      },
        h('div', { className: 'sp-item-clip' },
          h('div', { className: 'sp-item-details' },
            h('p', null,
              h('span', { className: 'sp-detail-label' }, `${TEXT.originalName}：`),
              h('code', null, name),
            ),
            blocks.map((block, index) => h('p', {
              key: index,
              lang: block.zh ? 'zh-CN' : undefined,
            },
              block.label ? h('span', { className: 'sp-detail-label' }, `${block.label}：`) : null,
              block.text,
            )),
          ),
        ),
      ),
    )
  })

  return function SkillPickerChip(props) {
    const sessionId = props?.sessionId
    const cwd = typeof props?.useSessions === 'function'
      ? props.useSessions(state => (typeof sessionId === 'string' ? state?.byId?.[sessionId]?.cwd : undefined))
      : undefined
    const hasCwd = typeof cwd === 'string' && cwd !== ''

    const [open, setOpen] = React.useState(false)
    const [state, setState] = React.useState(null)
    const [error, setError] = React.useState(null)
    const [errorKind, setErrorKind] = React.useState(null)
    const [busy, setBusy] = React.useState(false)
    const [query, setQuery] = React.useState('')
    const [anchor, setAnchor] = React.useState(null)
    const [showSystem, setShowSystem] = React.useState(false)
    // Stable id for the fold region referenced by `aria-controls`.
    const systemId = React.useId ? React.useId() : 'skill-picker-system'
    const buttonRef = React.useRef(null)
    const panelRef = React.useRef(null)
    const wasOpenRef = React.useRef(false)
    const epochRef = React.useRef(0)
    const loadAbortRef = React.useRef(null)
    const saveAbortRef = React.useRef(null)
    const confirmedRef = React.useRef(null)
    const preferenceRef = React.useRef({ level: 'entry', described: [] })
    /** Bumped on every edit so a quiet reload cannot overwrite newer input. */
    const editRef = React.useRef(0)
    const desiredRef = React.useRef(null)
    const failedRef = React.useRef(null)
    const savingRef = React.useRef(false)

    const url = stateUrl(getDocument()?.baseURI, cwd, sessionId)

    const loadState = React.useCallback(async (quiet = false) => {
      if (!quiet) {
        setState(null)
        setBusy(false)
        confirmedRef.current = null
        desiredRef.current = null
        failedRef.current = null
        savingRef.current = false
        preferenceRef.current = { level: 'entry', described: [] }
      }
      if (typeof sessionId !== 'string' || !hasCwd) return
      loadAbortRef.current?.abort()
      const controller = new AbortController()
      loadAbortRef.current = controller
      const epoch = epochRef.current
      const editAtStart = editRef.current
      setError(null)
      setErrorKind(null)
      try {
        const response = await fetchImpl(url, { headers: { accept: 'application/json' }, signal: controller.signal })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const next = normalizeState(await response.json())
        if (epoch !== epochRef.current || controller.signal.aborted) return
        // An edit made while a quiet refresh was in flight must win; dropping
        // this response keeps the optimistic selection on screen.
        if (quiet && editAtStart !== editRef.current) return
        confirmedRef.current = next
        preferenceRef.current = next.preference
        setState(next)
      } catch (failure) {
        if (epoch !== epochRef.current || failure?.name === 'AbortError') return
        setErrorKind('load')
        setError(failure instanceof Error ? failure.message : String(failure))
      }
    }, [url, sessionId, hasCwd, fetchImpl])

    React.useEffect(() => {
      void loadState(false)
      return () => {
        epochRef.current += 1
        loadAbortRef.current?.abort()
        saveAbortRef.current?.abort()
      }
    }, [loadState])

    const drain = React.useCallback(async () => {
      if (savingRef.current || typeof sessionId !== 'string' || !hasCwd) return
      savingRef.current = true
      saveAbortRef.current?.abort()
      const controller = new AbortController()
      saveAbortRef.current = controller
      const epoch = epochRef.current
      const requestUrl = url
      let lastAttempt = null
      setBusy(true)
      setError(null)
      setErrorKind(null)
      try {
        while (desiredRef.current !== null) {
          const next = desiredRef.current
          desiredRef.current = null
          lastAttempt = next
          const response = await fetchImpl(requestUrl, {
            method: 'PUT',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify(next),
            signal: controller.signal,
          })
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          const body = normalizeState(await response.json())
          if (epoch !== epochRef.current) return
          confirmedRef.current = body
          // A newer edit arrived while this request was in flight; keep the
          // optimistic preference and send it next.
          if (desiredRef.current === null) {
            preferenceRef.current = body.preference
            setState(body)
             if (body.warning !== null) {
               setErrorKind('refresh')
               setError(TEXT.listRefreshFailed)
             } else {
               setErrorKind(null)
               setError(null)
             }
          }
        }
      } catch (failure) {
        if (epoch !== epochRef.current || failure?.name === 'AbortError') return
        failedRef.current = desiredRef.current ?? lastAttempt
        desiredRef.current = null
        const confirmed = confirmedRef.current
        if (confirmed !== null) {
          preferenceRef.current = confirmed.preference
          setState(confirmed)
        }
        setErrorKind('save')
        setError(failure instanceof Error ? failure.message : String(failure))
      } finally {
        if (epoch === epochRef.current) {
          savingRef.current = false
          setBusy(false)
          if (desiredRef.current !== null) void drain()
        }
      }
    }, [url, sessionId, hasCwd, fetchImpl])

    // `state === null` is the only thing `save` reads from the payload, so the
    // boolean (not the whole object) is its dependency: the callback then keeps
    // one identity across reloads and `SkillItem` can skip unchanged rows.
    const hasState = state !== null
    const save = React.useCallback((next) => {
      if (typeof sessionId !== 'string' || !hasCwd || !hasState) return
      editRef.current += 1
      desiredRef.current = next
      failedRef.current = null
      preferenceRef.current = next
      setError(null)
      setErrorKind(null)
      setState(previous => (previous === null ? previous : { ...previous, preference: next }))
      void drain()
    }, [sessionId, hasCwd, hasState, drain])

    const retry = React.useCallback(() => {
      if (state === null || errorKind === 'load' || errorKind === 'refresh') {
        void loadState(false)
        return
      }
      const next = failedRef.current ?? preferenceRef.current
      desiredRef.current = next
      failedRef.current = null
      setError(null)
      setErrorKind(null)
      void drain()
    }, [state, errorKind, loadState, drain])

    // Checkbox handler: only the described set changes, never the level, and a
    // selection is ignored outside `entry` where checkboxes are read-only.
    const onToggleSkill = React.useCallback((name, checked) => {
      const current = preferenceRef.current
      if (current.level !== 'entry') return
      save({ level: current.level, described: setDescribed(current.described, name, checked) })
    }, [save])

    const openPopover = React.useCallback(() => {
      setShowSystem(false)
      const element = buttonRef.current
      const win = getWindow()
      if (element === null || element === undefined || win === undefined) {
        setOpen(true)
        // A pending failed save keeps its retry affordance and the confirmed
        // state on screen; a quiet refresh would clear both.
        if (failedRef.current === null && !savingRef.current) void loadState(true)
        return
      }
      const rect = element.getBoundingClientRect()
      setAnchor(panelAnchor(rect, { width: win.innerWidth, height: win.innerHeight }))
      setOpen(true)
      if (failedRef.current === null && !savingRef.current) void loadState(true)
    }, [getWindow, loadState])

    React.useEffect(() => {
      if (!open) return undefined
      const win = getWindow()
      const document0 = getDocument()
      if (win === undefined || document0 === undefined) return undefined
      const onResize = () => {
        const element = buttonRef.current
        if (element === null || element === undefined) return
        setAnchor(panelAnchor(element.getBoundingClientRect(), { width: win.innerWidth, height: win.innerHeight }))
      }
      const onPointerDown = (event) => {
        const target = event.target
        if (panelRef.current?.contains(target) === true || buttonRef.current?.contains(target) === true) return
        setOpen(false)
      }
      const onKeyDown = (event) => { if (event.key === 'Escape') setOpen(false) }
      win.addEventListener('resize', onResize)
      document0.addEventListener('pointerdown', onPointerDown, true)
      document0.addEventListener('keydown', onKeyDown)
      return () => {
        win.removeEventListener('resize', onResize)
        document0.removeEventListener('pointerdown', onPointerDown, true)
        document0.removeEventListener('keydown', onKeyDown)
      }
    }, [open, getWindow, getDocument])

    React.useEffect(() => {
      if (!open && wasOpenRef.current) buttonRef.current?.focus?.()
      wasOpenRef.current = open
    }, [open])

    // The fold is a viewing preference: a different Session starts collapsed.
    React.useEffect(() => { setShowSystem(false) }, [sessionId])

    const preference = state?.preference ?? { level: 'entry', described: [] }
    const locked = state?.locked ?? null
    const skills = state?.skills ?? []
    const effective = effectiveSelection(preference, locked)
    const described = describedCount(skills, effective)
    const levelLabel = TEXT.levels[effective.level]?.label ?? effective.level
    const chipLabel = savingRef.current
      ? `${TEXT.chip} · ${TEXT.saving}`
      : typeof sessionId !== 'string'
        ? TEXT.chip
        : !hasCwd || state === null
          ? TEXT.chip
          : `${TEXT.chip} ${described}/${skills.length}`

    const button = h('button', {
      type: 'button',
      ref: buttonRef,
      'aria-haspopup': 'dialog',
      'aria-expanded': open,
      'aria-label': `${TEXT.chip}：${levelLabel}${locked === null ? '' : '，已锁定'}`,
      title: !hasCwd
        ? TEXT.cwdMissing
        : locked === null
          ? `${levelLabel} · ${TEXT.levels[effective.level]?.hint ?? ''}`
          : `${TEXT.locked} · ${levelLabel}`,
      onClick: () => (open ? setOpen(false) : openPopover()),
      style: chipStyle(open),
    }, chipLabel, locked === null ? null : ' 🔒')

    if (typeof sessionId !== 'string') return null
    if (!open) return button

    const loaded = state !== null
    const canEdit = loaded && hasCwd
    const groups = findSkillGroups(skills, query, SKILLS_ZH)
    const matchCount = groups.extension.length + groups.system.length

    const maxHeight = anchor?.maxHeight ?? 600
    const width = anchor?.width ?? 400
    const isEntry = preference.level === 'entry'
    const selected = new Set(preference.described)
    const chars = loaded ? estimateChars(skills, preference.level, preference.described) : null
    const listMessage = !loaded
      ? (!hasCwd ? TEXT.cwdMissing : error != null ? TEXT.loadFailed : TEXT.loading)
      : skills.length === 0
        ? TEXT.listEmpty
        : matchCount === 0
          ? TEXT.empty
          : null

    const systemHint = groups.searching
      ? `底层优化匹配 ${groups.system.length} 项${!showSystem && groups.system.length > 0 ? '，开启后查看' : ''}`
      : `共 ${groups.systemTotal} 项，仅影响列表显示`
    // One line of mode copy: the first-build note rides the level hint instead of
    // taking its own row, so the list keeps the pixels.
    const levelHint = [
      TEXT.levels[preference.level].hint,
      !isEntry ? '切回「仅入口」可继续使用原有勾选' : '',
      locked === null && canEdit ? '首次生成目录前，修改立即生效' : '',
    ].filter(Boolean).join('。') + '。'
    // The switch is the only control for the fold; `inert` keeps the collapsed
    // rows out of the tab order, which `aria-hidden` alone cannot do.
    const systemControl = loaded && groups.systemTotal > 0 && h('div', { className: 'sp-system-control' },
      h('button', {
        type: 'button',
        className: 'sp-system-switch',
        role: 'switch',
        'aria-checked': showSystem,
        'aria-controls': systemId,
        'aria-describedby': groups.searching ? `${systemId}-hint` : undefined,
        onClick: () => setShowSystem(on => !on),
      },
        h('span', null, `${TEXT.systemSwitch}（${groups.systemTotal}）`),
        h('span', { className: 'sp-switch-track', 'aria-hidden': true }),
      ),
      groups.searching && h('p', { id: `${systemId}-hint`, className: 'sp-hint', role: 'status' }, systemHint),
    )

    // Every row keeps its original `{ name, description }`; the dictionary only
    // adds display text, so selection and counting stay on the raw values.
    function renderRow({ skill, titleZh, summaryZh, descriptionZh, status }) {
      const checked = selected.has(skill.name)
      return h(SkillItem, {
        key: skill.name,
        name: skill.name,
        titleZh,
        summaryZh,
        descriptionZh,
        status,
        description: skill.description,
        checked,
        editable: canEdit && isEntry,
        describedHere: skill.description !== '' &&
          (preference.level === 'full' || (isEntry && checked)),
        onToggle: onToggleSkill,
      })
    }

    const renderRows = rows => h('ul', { className: 'sp-group-rows', role: 'list' }, rows.map(renderRow))

    const panel = h('div', {
      ref: panelRef,
      role: 'dialog',
      'aria-label': TEXT.title,
      className: 'dsh-sp',
      'data-compact': maxHeight < (width < 300 ? 480 : 440),
      style: {
        left: anchor?.left ?? 8,
        ...(anchor?.top != null ? { top: anchor.top } : { bottom: anchor?.bottom ?? 60 }),
        width,
        maxWidth: 'calc(100vw - 16px)',
        maxHeight,
      },
    },
    h('style', null, PANEL_CSS),
    h('header', { className: 'sp-head' },
      h('div', null, h('h2', null, TEXT.title), h('p', { className: 'sp-hint' }, TEXT.subtitle)),
      h('button', {
        type: 'button',
        className: 'sp-action',
        'aria-label': TEXT.close,
        autoFocus: true,
        onClick: () => setOpen(false),
      }, '×'),
    ),
    h('div', { className: 'sp-body' },
      h('div', { className: 'sp-controls' },
        h('p', { className: 'sp-alert' }, TEXT.noDisable),
        locked
          ? h('div', { className: 'sp-alert', 'data-tone': 'warn' },
            h('strong', null, `${TEXT.currentSession}：${TEXT.lockedCount} · ${describedCount(skills, locked)} 项带描述`),
            h('p', null, `${TEXT.lockedDetail} 当前会话采用「${TEXT.levels[locked.level]?.label ?? locked.level}」。`))
          : null,
        h('div', { className: 'sp-alert', 'data-tone': 'info' },
          h('strong', null, `${TEXT.newSessions}：${TEXT.newSessionCount} · ${describedCount(skills, preference)} 项带描述`),
          h('p', null, locked === null ? TEXT.saveConfirmed : '保存后，在此目录新建会话时使用下面的设置。')),
        // The level control and the filter share one row so the list keeps the
        // vertical space; at compact widths they wrap and each takes a full row.
        h('div', { className: 'sp-toolbar' },
          h('div', { className: 'sp-segments', role: 'radiogroup', 'aria-label': '技能描述档位' },
            LEVELS.map(level => h('label', { key: level, className: 'sp-segment' },
              h('input', {
                type: 'radio',
                name: `skill-picker-level-${sessionId}`,
                checked: preference.level === level,
                disabled: !canEdit,
                onChange: () => save({ level, described: preferenceRef.current.described }),
              }),
              h('span', null, TEXT.levels[level].label),
            )),
          ),
          h('input', {
            type: 'search',
            className: 'sp-search',
            value: query,
            placeholder: TEXT.search,
            'aria-label': TEXT.search,
            disabled: !canEdit,
            onChange: event => setQuery(event.target.value),
          }),
        ),
        h('p', { className: 'sp-hint' }, levelHint),
        systemControl,
      ),
      h('div', { className: 'sp-list', role: 'region', 'aria-label': '技能列表', tabIndex: 0 },
        listMessage != null && h('p', { className: 'sp-empty sp-hint' }, listMessage),
        listMessage == null && h('section', null,
          h('h3', { className: 'sp-group-title' }, `${TEXT.extensionGroup}（${groups.extension.length}）`),
          groups.extension.length > 0
            ? renderRows(groups.extension)
            : h('p', { className: 'sp-empty sp-hint' }, showSystem ? TEXT.extensionEmpty : TEXT.systemOnly),
        ),
        loaded && groups.systemTotal > 0 && h('div', {
          id: systemId,
          className: 'sp-system-fold',
          'data-open': showSystem,
          'aria-hidden': !showSystem,
          ref: node => { if (node) node.inert = !showSystem },
        },
          h('div', { className: 'sp-fold-inner' },
            h('section', null,
              h('h3', { className: 'sp-group-title' }, `${TEXT.systemGroup}（${groups.system.length}）`),
              groups.system.length > 0
                ? renderRows(groups.system)
                : h('p', { className: 'sp-empty sp-hint' }, TEXT.systemEmpty),
            ),
          ),
        ),
      ),
    ),
    h('footer', { className: 'sp-foot' },
      error != null && h('div', { className: 'sp-feedback' },
        h('span', { role: 'alert', className: 'sp-error', title: error },
          errorKind === 'save' ? '保存未确认，已显示上次确认的设置。' : errorKind === 'refresh' ? TEXT.listRefreshFailed : TEXT.loadFailed),
        h('button', { type: 'button', className: 'sp-action', onClick: retry }, TEXT.retry),
      ),
      h('div', { role: 'status', className: 'sp-hint' }, busy ? TEXT.saving : ''),
      chars != null && h('div', { className: 'sp-stats' },
        `${chars} ${TEXT.chars} ≈ ${estimateTokens(chars)} ${TEXT.tokens}`),
    ))

    const document0 = getDocument()
    if (document0 === undefined) return button
    return h(React.Fragment, null, button, createPortal(panel, document0.body))
  }
}

// --- presentation -----------------------------------------------------------
// Theme tokens come from @deepseek-ai/dsh-client-ui-theme. Panel styling lives
// in PANEL_CSS, mounted with the panel itself.

const BORDER = 'var(--dsw-alias-border-l1)'
const MUTED = 'var(--dsw-alias-label-secondary)'
const BRAND = 'var(--dsw-alias-brand-primary)'

function chipStyle(active) {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    height: '26px',
    padding: '0 8px',
    fontSize: '12px',
    lineHeight: '1',
    color: active ? BRAND : MUTED,
    background: active ? 'color-mix(in srgb, currentColor 12%, transparent)' : 'transparent',
    border: `1px solid ${active ? 'color-mix(in srgb, currentColor 40%, transparent)' : BORDER}`,
    borderRadius: '999px',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  }
}

/**
 * Place the popover above the chip when there is room, otherwise below it, and
 * never taller than the side it occupies.
 * @param rect - the chip's bounding rect, in CSS pixels.
 * @param viewport - `innerWidth` and `innerHeight`, in CSS pixels.
 * @returns absolute placement plus a hard pixel `maxHeight`.
 */
function panelAnchor(rect, viewport) {
  const gap = 8
  const margin = 8
  const width = Math.min(400, Math.max(240, viewport.width - 16))
  const left = Math.max(margin, Math.min(rect.left, viewport.width - width - margin))
  const spaceAbove = rect.top - gap - margin
  const spaceBelow = viewport.height - rect.bottom - gap - margin
  const below = spaceAbove < 320 && spaceBelow > spaceAbove
  // No fixed floor: a floor bigger than the free space would push the panel
  // past the viewport edge. Compact mode keeps a short panel usable instead.
  const maxHeight = Math.min(600, Math.max(0, below ? spaceBelow : spaceAbove))
  return below
    ? { left, width, top: rect.bottom + gap, maxHeight }
    : { left, width, bottom: viewport.height - rect.top + gap, maxHeight }
}

// --- registration -----------------------------------------------------------

/**
 * Register the chip into the composer tool row.
 * @param ctx - Client plugin context (provides `slots`).
 * @param React - the page's React instance.
 * @param runtime - optional injection seam forwarded to {@link createChip}.
 * @returns nothing; disposal rides the Slot registration effect.
 */
function registerClient(ctx, React, runtime = {}) {
  if (ctx === null || ctx === undefined || ctx.slots === undefined) throw new Error('skill-picker: client context has no slots service')
  if (React === null || React === undefined || typeof React.createElement !== 'function') throw new Error('skill-picker: React is required')
  const Chip = createChip(React, runtime)
  ctx.slots.inject(SLOT, () => ctx.slots.register({
    name: SLOT,
    id: ENTRY_ID,
    order: 40,
    label: TEXT.chip,
  }, Chip))
}


    return {
      inject: ['slots'],
      apply(ctx) {
        registerClient(ctx, React, {
          createPortal: ReactDOM !== null && ReactDOM !== undefined && typeof ReactDOM.createPortal === 'function'
            ? ReactDOM.createPortal
            : undefined,
          skillsZh: JSON.parse("{\"mma-contest-orchestrator\":{\"titleZh\":\"数学建模竞赛主控\",\"summaryZh\":\"从选题、建模、求解到论文与评审的竞赛全流程。\",\"descriptionZh\":\"数学建模竞赛的总控技能：负责选题、问题分析、建模假设、求解、结果检验、论文撰写与赛前评审的完整流程，并把各阶段分派给下面的子技能。\",\"aliases\":[\"数学建模\",\"竞赛\",\"美赛\",\"国赛\"],\"status\":\"inferred\"},\"mma-story\":{\"titleZh\":\"网文写作工具箱\",\"summaryZh\":\"按需求路由到写作、拆解、审稿等网文技能。\",\"descriptionZh\":\"网文写作的总入口：按你的需求把任务分派到续写、拆解、审稿等具体写作技能，本身不直接产出正文。\",\"aliases\":[\"小说\",\"网文\",\"写作\"],\"status\":\"inferred\"},\"office\":{\"titleZh\":\"办公文档处理\",\"summaryZh\":\"创建或编辑 Word、Excel、PPT，并查看 PDF。\",\"descriptionZh\":\"创建或编辑 Office 文件；查看 Office 文件和 PDF。在渲染、转换或重算之前先加载，才能启用 office_render、office_convert 和 office_recalculate 这几个下一步工具。\",\"aliases\":[\"表格\",\"幻灯片\",\"文档\",\"PDF\"],\"group\":\"extension\",\"status\":\"verified\"},\"ppt-master\":{\"titleZh\":\"演示文稿制作\",\"summaryZh\":\"生成可编辑的 PPTX，或重建、美化现有幻灯片。\",\"descriptionZh\":\"由 AI 驱动的演示文稿工作流：生成可编辑的 PPTX 文稿与幻灯片，还原页面视觉，建立可复用的品牌/风格/版式/整套文稿工作区，填充原生 PPTX 模板，并增强已完成的 PPTX 文件。当用户要求创建、生成、还原、重新生成、美化、重新设计、套模板、填充或增强一份演示文稿、PPT、PPTX、幻灯片或课件（包括为其添加旁白或动画），要求做成带旁白或自动播放的演示视频，或提到 ppt-master 时使用。\",\"aliases\":[\"PPT\",\"幻灯片\",\"课件\"],\"group\":\"extension\",\"status\":\"verified\"},\"dsh-doc\":{\"titleZh\":\"DSH 使用与插件文档\",\"summaryZh\":\"查询 DSH 功能、设置和插件开发文档。\",\"descriptionZh\":\"当任务需要关于 DeepSeek Harness（DSH）本身的事实时使用，例如运行中的安装里某个功能、设置、插件、代理预设、工具或 Cordis API 是怎么工作的；当用户要求设计、评审、构建、安装、启用或调试 DSH 插件、bundle、MCP 连接、代理预设、插件图标或详情页，或 DSH 工具定义与 skill 时；以及把插件或 profile 升级到新版 DSH 时使用。加载它不会授予修改文件或 profile 的权限。\",\"aliases\":[\"插件\",\"文档\",\"harness\"],\"group\":\"extension\",\"status\":\"verified\"},\"mma-web-access\":{\"titleZh\":\"联网与网页操作\",\"summaryZh\":\"搜索、抓取网页，处理需要登录的站点。\",\"descriptionZh\":\"联网取资料：搜索、抓取网页正文、处理需要登录或需要点击才能展开的站点，适合查实时信息或把在线页面内容整理下来。\",\"aliases\":[\"搜索\",\"抓取\",\"登录\",\"浏览器\"],\"group\":\"extension\",\"status\":\"inferred\"},\"humanizer\":{\"titleZh\":\"写作去 AI 腔\",\"summaryZh\":\"改写文本，去掉模板腔和 AI 写作痕迹。\",\"descriptionZh\":\"改写一段文本，去掉模板化句式、空泛过渡和明显的 AI 写作痕迹，让中文读起来更像真人自然写作，同时不改变原意。\",\"aliases\":[\"去AI味\",\"改写\",\"润色\"],\"group\":\"extension\",\"status\":\"inferred\"},\"video-notes\":{\"titleZh\":\"视频笔记\",\"summaryZh\":\"把视频链接转成带关键截图的 Markdown 总结。\",\"descriptionZh\":\"把视频链接（例如 B 站视频）转成带时间点和关键截图的 Markdown 笔记，适合把讲座、教程、访谈整理成可检索的文字材料。\",\"aliases\":[\"视频总结\",\"BV\",\"b站\"],\"group\":\"extension\",\"status\":\"inferred\"},\"grill-me\":{\"titleZh\":\"方案拷问\",\"summaryZh\":\"连环追问，把方案里没想清的分支问明白。\",\"descriptionZh\":\"对你的方案连环追问：逐个指出没想清的分支、没验证的假设和可能翻车的地方，适合在动手写代码或交方案之前先做一次压力测试。\",\"aliases\":[\"拷问\",\"追问\",\"压力测试\"],\"group\":\"extension\",\"status\":\"inferred\"},\"mmz-workflow-orchestrator\":{\"titleZh\":\"建模工作流编排\",\"summaryZh\":\"检查建模工作区状态，判断阶段并给出下一步动作。\",\"descriptionZh\":\"检查数学建模工作区，按子问题评估精简门禁或提交门禁，更新机器可读的清单文件，判定改动影响范围，并给出唯一的下一个动作，不重复下游已经完成的工作。\",\"aliases\":[\"建模流程\",\"进度\",\"下一步\"],\"group\":\"extension\",\"status\":\"verified\"},\"diagnose-windows-sandbox-acl\":{\"titleZh\":\"Windows 沙箱权限诊断\",\"summaryZh\":\"排查目录读写失败是否由 Windows 文件权限引起。\",\"descriptionZh\":\"在 Windows 上遇到意料之外的 DSH 沙箱访问拒绝时使用：工作区写入或列目录失败，或者本该能读的路径读不到。内置命令会检查该路径及其每一级父目录，并在同一次运行里修掉它能证明的 ACL 问题。预期内的沙箱限制拒绝不需要修 ACL。\",\"aliases\":[\"ACL\",\"权限不足\",\"拒绝访问\"],\"group\":\"system\",\"status\":\"verified\"},\"mma-skill-audit-cleanup\":{\"titleZh\":\"技能库审计清理\",\"summaryZh\":\"按真实使用记录盘点技能，产出归档与清理建议。\",\"descriptionZh\":\"按真实调用记录盘点技能库，找出长期没用、重复或命名混乱的技能，产出归档与清理建议，适合技能越装越多、选择困难的时候。\",\"aliases\":[\"技能清理\",\"技能盘点\",\"技能太多\"],\"group\":\"system\",\"status\":\"inferred\"},\"office-docx\":{\"titleZh\":\"Word 文档\",\"summaryZh\":\"生成或修改 docx 文档，排版正文与标题。\",\"descriptionZh\":\"创建、读取、编辑和校验 Word 文档（.docx），负责标题层级、正文排版和样式；产出物是可直接打开的 docx 文件。\",\"aliases\":[\"Word\",\"docx\"],\"group\":\"system\",\"status\":\"inferred\"},\"office-pptx\":{\"titleZh\":\"PPT 演示文稿\",\"summaryZh\":\"生成或修改 pptx 幻灯片与版式。\",\"descriptionZh\":\"创建、读取、编辑和校验 PowerPoint 演示文稿（.pptx），处理幻灯片内的文字、图片、表格与版式。\",\"aliases\":[\"PPTX\",\"演示稿\"],\"group\":\"system\",\"status\":\"inferred\"},\"office-xlsx\":{\"titleZh\":\"Excel 表格\",\"summaryZh\":\"生成或修改 xlsx 表格、公式与图表。\",\"descriptionZh\":\"读取、创建、编辑和校验 Excel 工作簿（.xlsx），可写公式、图表和格式，重算后交付可用的表格文件。\",\"aliases\":[\"Excel\",\"xlsx\"],\"group\":\"system\",\"status\":\"inferred\"},\"mma-story-long-write\":{\"titleZh\":\"长篇续写\",\"summaryZh\":\"按设定和大纲续写长篇小说章节。\",\"descriptionZh\":\"按已有设定、大纲和前文续写长篇小说章节，保持人物、时间线和伏笔一致。\",\"aliases\":[\"长篇\",\"续写\"],\"group\":\"system\",\"status\":\"inferred\"},\"mma-story-long-analyze\":{\"titleZh\":\"长篇拆解\",\"summaryZh\":\"拆解长篇小说的结构、节奏和人物线。\",\"descriptionZh\":\"拆解长篇小说的结构、节奏、人物线和爽点分布，用于写续作前先看懂原作。\",\"aliases\":[\"拆书\",\"长篇分析\"],\"group\":\"system\",\"status\":\"inferred\"},\"memory-config\":{\"titleZh\":\"记忆功能配置\",\"summaryZh\":\"排查和调整 MemSearch 记忆的保存与索引行为。\",\"descriptionZh\":\"关于 MemSearch 记忆功能的配置：该记什么、记到哪里、项目说明文件与用户画像文件怎么维护、索引出问题时怎么修，以及换版本后的兼容处理。\",\"aliases\":[\"记忆设置\",\"MemSearch\",\"索引\"],\"group\":\"extension\",\"status\":\"missing\"},\"memory-recall\":{\"titleZh\":\"查找以前的记录\",\"summaryZh\":\"在过去的会话记忆里找相关决定和上下文。\",\"descriptionZh\":\"当问题可能沿用以前的工作结论、决定或上下文时使用：检索 MemSearch 保存的历史记忆，找出相关记录再回答，避免凭空猜测。\",\"aliases\":[\"记忆召回\",\"以前聊过\",\"历史记录\"],\"group\":\"extension\",\"status\":\"missing\"},\"memory-to-skill\":{\"titleZh\":\"把流程沉淀成技能\",\"summaryZh\":\"把刚做过或过去做过的工作流做成可复用技能。\",\"descriptionZh\":\"把记忆里的工作流提炼成可重复使用的技能：整理步骤、补上触发条件，生成技能文件并安装，适合刚完成一套流程、想下次直接复用的时候。\",\"aliases\":[\"生成技能\",\"沉淀技能\",\"封装流程\"],\"group\":\"extension\",\"status\":\"missing\"},\"univer\":{\"titleZh\":\"Univer 工作目录\",\"summaryZh\":\"创建、编辑、导入导出多单元 .univer 文件。\",\"descriptionZh\":\"Univer 的统一入口：创建、查看、编辑、导入导出包含表格、文档、幻灯片、数据库、画布等多类内容的 .univer 文件，并负责各单元之间的协作与交接。\",\"aliases\":[\"univer 文件\",\"多单元\"],\"group\":\"extension\",\"status\":\"missing\"},\"univer-sheet\":{\"titleZh\":\"Univer 表格\",\"summaryZh\":\"编辑表格数据、公式、图表与格式。\",\"descriptionZh\":\"编辑 Univer 表格单元：写入数值与公式、设置格式、做图表、筛选、透视和校验，并支持 xlsx、csv 导入导出。\",\"aliases\":[\"电子表格\",\"公式\",\"透视表\"],\"group\":\"extension\",\"status\":\"missing\"},\"univer-doc\":{\"titleZh\":\"Univer 文档\",\"summaryZh\":\"编写带标题、表格、页眉页脚的长文档。\",\"descriptionZh\":\"编写 Univer 文档单元：标题层级、富文本、列表、表格、图片、页眉页脚与分页，可导入导出 docx，适合正式报告和长文档。\",\"aliases\":[\"长文档\",\"排版\",\"报告\"],\"group\":\"extension\",\"status\":\"missing\"},\"univer-slide\":{\"titleZh\":\"Univer 幻灯片\",\"summaryZh\":\"制作和改版演示文稿的页面与版式。\",\"descriptionZh\":\"制作和改版 Univer 幻灯片单元：页面结构、图形、文字、表格、图表和过渡效果，每页可编译校验，支持 pptx 导入导出。\",\"aliases\":[\"演示文稿\",\"页面版式\"],\"group\":\"extension\",\"status\":\"missing\"},\"univer-base\":{\"titleZh\":\"Univer 数据库\",\"summaryZh\":\"建表、字段、记录、视图和公式。\",\"descriptionZh\":\"操作 Univer 数据库单元：建表和字段、录入记录、配置视图、写公式字段，并支持导入导出，适合结构化的清单与台账。\",\"aliases\":[\"数据表\",\"台账\",\"记录\"],\"group\":\"extension\",\"status\":\"missing\"},\"univer-board\":{\"titleZh\":\"Univer 画布\",\"summaryZh\":\"在画布上摆图形、连线、图片和图表。\",\"descriptionZh\":\"在 Univer 画布单元上排版：图形、文字、连线路由、图片和原生图表，适合流程图、思维导图和看板。\",\"aliases\":[\"看板\",\"流程图\",\"白板\"],\"group\":\"extension\",\"status\":\"missing\"},\"univer-cross-unit-formula\":{\"titleZh\":\"跨单元公式\",\"summaryZh\":\"让一个单元读取另一个单元的表格数据。\",\"descriptionZh\":\"编写和校验跨单元公式：让表格单元格或图形读取同一 .univer 文件里另一个单元的区域或数据表字段，适合汇总页和仪表盘。\",\"aliases\":[\"跨表格引用\",\"联动\"],\"group\":\"extension\",\"status\":\"missing\"},\"univer-embed\":{\"titleZh\":\"嵌入其他单元\",\"summaryZh\":\"在一个单元里显示另一个单元的内容。\",\"descriptionZh\":\"把一个 Univer 单元嵌进另一个单元：让文档、幻灯片、表格或看板直接展示同一文件里其他单元的内容，适合做汇总报告和仪表盘。\",\"aliases\":[\"嵌入\",\"引用内容\"],\"group\":\"extension\",\"status\":\"missing\"},\"genui\":{\"titleZh\":\"结构化界面渲染\",\"summaryZh\":\"用 dsh-ui 围栏在回复里渲染结构化交互界面，适合要点、对比、流程和状态\",\"descriptionZh\":\"通过 dsh-ui 围栏在正文中渲染结构化的交互式界面。凡是结构化呈现比整段文字更清楚的时候都可以使用，比如要点、强调、对比、流程、步骤、状态、数据、演示和交互。所有用户可见的文字都要与对话语言保持一致。\",\"status\":\"inferred\"},\"guizang-page-skill\":{\"titleZh\":\"单页网页排版\",\"summaryZh\":\"把文档、文章或笔记排成单页 HTML，PDF 与长图由脚本导出，不提供公众号导出\",\"status\":\"inferred\"},\"guizang-ppt-skill\":{\"titleZh\":\"网页演示文稿\",\"summaryZh\":\"生成单文件网页 PPT，含 WebGL 背景、演讲者视图，分电子杂志与瑞士两种风格\",\"status\":\"inferred\"},\"guizang-social-card-skill\":{\"titleZh\":\"社交卡片与实况图\",\"summaryZh\":\"生成小红书图文、Live Photo 实况拼图和公众号封面，素材可来自文章或视频\",\"descriptionZh\":\"从文章、脚本、截图、产品笔记、字幕、照片或用户提供的视频，生成归藏风格的社交卡片图组、Live Photo 动态卡片、素材优先的 Live Photo 拼图版式、三连 Live Photo 拼贴、长视频转 Live Photo 处理，以及微信公众号封面组。当用户要求小红书图文、Rednote/Xiaohongshu 图片、社交卡片、轮播图、3:4 封面、Live Photo、实况照片、单视频实况拼图、二宫格实况拼图、三连实况拼图、四宫格实况拼图、微信公众号封面、微信 21:9 + 1:1 封面、Swiss Style 或杂志风社交图片时使用。\",\"status\":\"inferred\"},\"guizang-voice\":{\"titleZh\":\"个人语气档案\",\"summaryZh\":\"从旧文和修改意见里学用户的写作语气，存成本地档案，写作前先读它\",\"status\":\"inferred\"},\"humanizer-zh\":{\"titleZh\":\"中文去套话润色\",\"summaryZh\":\"润色中文文本，清掉空话和模板化表达，保留事实与作者声音，不判断作者身份\",\"status\":\"inferred\"},\"mma-academic-writing\":{\"titleZh\":\"数模论文写作质控\",\"summaryZh\":\"数学建模论文的学术表达与结构质量控制入口，只改普通正文并保护公式、引用、数字与图表编号。\",\"status\":\"inferred\"},\"mma-browser-cdp\":{\"titleZh\":\"Chrome 浏览器控制\",\"summaryZh\":\"用 CDP 控制 Chrome 复用登录态，可执行 JS、截图和提取认证令牌。\",\"descriptionZh\":\"当需要通过 CDP（Chrome DevTools Protocol）控制 Chrome 浏览器以复用已有登录会话时使用本技能。涵盖：以调试模式启动 Chrome、打开 URL、等待页面加载、执行 JavaScript、拍摄快照，以及提取认证令牌。触发词：browser automation、CDP、agent-browser、浏览器操作、操作浏览器、Chrome CDP、复用登录态、extract token from browser。\",\"status\":\"inferred\"},\"mma-darwin-skill\":{\"titleZh\":\"技能优化与评分\",\"summaryZh\":\"用八维评分与爬山法优化 SKILL.md，经测试提示验证改进，并生成可视化结果卡片。\",\"descriptionZh\":\"Darwin Skill（达尔文.skill）：受 Karpathy 的 autoresearch 启发的自主技能优化器。用八维评分表（结构 + 有效性）评估 SKILL.md 文件，运行带 git 版本控制的爬山法，通过测试提示验证改进，并生成可视化结果卡片。当用户提到「优化skill」「skill评分」「自动优化」「auto optimize」「skill质量检查」「达尔文」「darwin」「帮我改改skill」「skill怎么样」「提升skill质量」「skill review」「skill打分」时使用。\",\"status\":\"inferred\"},\"mma-data-science-stack\":{\"titleZh\":\"数据科学全链路\",\"summaryZh\":\"数学建模数据题全链路：EDA、预处理与特征工程、统计推断、机器学习、时间序列与调参。\",\"status\":\"inferred\"},\"mma-figure-generation\":{\"titleZh\":\"论文图表生成\",\"summaryZh\":\"用 matplotlib/seaborn 经三阶段流程生成发表级科研图表。\",\"descriptionZh\":\"用 matplotlib/seaborn 生成发表级质量的科学图表，采用三阶段流程（查询扩展、代码生成并执行、VLM 视觉反馈）。处理柱状图、折线图、热力图、训练曲线、消融图等。当用户需要论文用的图、图形或可视化时使用。\",\"status\":\"inferred\"},\"mma-fireworks-tech-graph\":{\"titleZh\":\"技术图表生成\",\"summaryZh\":\"生成架构、流程、时序等技术图表，导出 SVG、PNG、GIF 动效或离线交互 HTML。\",\"descriptionZh\":\"创建技术图表，例如软件架构、数据流、流程图、时序图、C4 评审、云部署、事件流、可观测性排查、agent/记忆系统、UML、ER、网络拓扑、时间线和技术概念图，然后导出 SVG、PNG、聚焦语义的 SVG 转 GIF 动效，或离线交互式 HTML。把「Generate a GIF」「生成 GIF」「制作 GIF」这类直接请求当作动效请求处理，并在用户要求可视化某个系统或工程概念时使用本技能。不要用于照片、位图作品或定量数据图表。\",\"status\":\"inferred\"},\"mma-markitdown-skill\":{\"titleZh\":\"文档转 Markdown\",\"summaryZh\":\"用 MarkItDown CLI 把 PDF、图片、音频和网页转成 Markdown。\",\"descriptionZh\":\"用 Microsoft 的 MarkItDown CLI（`markitdown`）把文档转换为 Markdown。支持 PDF、Word、PowerPoint、Excel、图片（OCR）、音频（转写）、HTML、YouTube 和 URL。当用户想把文件或 URL 转成 Markdown、从 PDF/图片中提取文本、转写音频/视频，或批量转换文档时使用。\",\"status\":\"inferred\"},\"mma-math-model-selector\":{\"titleZh\":\"模型选择路由\",\"summaryZh\":\"数学建模竞赛的题型到模型路由，按题型、数据规模和约束推荐模型框架与 Python 库。\",\"status\":\"inferred\"},\"mma-mathmodel-latex-skill\":{\"titleZh\":\"LaTeX 模板生成\",\"summaryZh\":\"为 MCM/ICM、国赛和 MathorCup 生成 LaTeX 论文模板与编译预检。\",\"descriptionZh\":\"为 MCM/ICM、CUMCM 和 MathorCup 生成稳定的 LaTeX 数学建模论文项目。在创建、改编、编译或预检竞赛论文模板时使用，包括 XeLaTeX、latexmk、PDF 检查、参考文献、附录，以及依规则而定的 AI 使用声明。触发：国赛/美赛/MathorCup/中文论文/LaTeX模板/论文排版/模板编译/数学建模论文。\",\"status\":\"inferred\"},\"mma-modelviz-skill\":{\"titleZh\":\"科研配图生成\",\"summaryZh\":\"从模板库选图型、改模板跑真实数据，产出论文级图表并做技术与视觉质检和修复。\",\"descriptionZh\":\"面向数学建模竞赛的科学可视化工作流。当用户想把自己的 CSV/XLSX/XLS 数据和一句自然语言的绘图需求，通过从现有模板目录中挑选、在不修改原模板的前提下改编选中的 Python 模板、执行绘图、检查技术与视觉质量，并在需要时修复明显问题，变成一张出版风格的科研图时使用。\",\"status\":\"inferred\"},\"mma-paper-node-review\":{\"titleZh\":\"论文节点审查\",\"summaryZh\":\"对论文 G0-G6 节点做只读审查，检查符号、元话语、负向回声与证据后给出修改清单。\",\"status\":\"inferred\"},\"mma-scipilot-figure-skill\":{\"titleZh\":\"数据可视化顾问\",\"summaryZh\":\"先剖析数据再推荐图型，拦截常见科研画图错误，产出期刊级数据图并与用户论证目标对齐。\",\"status\":\"inferred\"},\"mma-self-improvement\":{\"titleZh\":\"经验教训记录\",\"summaryZh\":\"记录错误、纠正与经验教训，供后续整理成修复，重要条目提升为项目记忆。\",\"descriptionZh\":\"捕获经验教训、错误和纠正，以实现持续改进。在以下情况使用：(1) 某条命令或操作意外失败，(2) 用户纠正 Claude（「不，那不对……」「其实……」），(3) 用户请求一项并不存在的能力，(4) 外部 API 或工具失败，(5) Claude 意识到自己的知识已过时或不正确，(6) 针对重复性任务发现了更好的做法。在重大任务之前也回顾一遍经验教训。\",\"status\":\"inferred\"},\"mma-story-cover\":{\"titleZh\":\"小说封面生成\",\"summaryZh\":\"按书名和作者判断题材，用 GPT-Image-2 生成带标题署名的网文封面\",\"status\":\"inferred\"},\"mma-story-deslop\":{\"titleZh\":\"网文去模板腔\",\"summaryZh\":\"检测并清除文本里的 AI 写作痕迹，让文字回到自然、非模板化的表达\",\"status\":\"inferred\"},\"mma-story-import\":{\"titleZh\":\"小说逆向导入\",\"summaryZh\":\"把已写成或半成品的小说反向解析成标准项目结构，按篇幅分流到续写流程\",\"status\":\"inferred\"},\"mma-story-long-scan\":{\"titleZh\":\"长篇扫榜\",\"summaryZh\":\"分析起点、番茄、晋江等平台的排行榜，提炼市场趋势和热门题材\",\"status\":\"inferred\"},\"mma-story-review\":{\"titleZh\":\"多视角对抗审查\",\"summaryZh\":\"多视角对抗审稿，agents 缺失或 spawn 失败时降级为单人审查\",\"status\":\"inferred\"},\"mma-story-setup\":{\"titleZh\":\"写作环境部署\",\"summaryZh\":\"为多款写作工具部署检查写作环境，Web AI 走 AGENTS.md 文件模式\",\"status\":\"inferred\"},\"mma-story-short-analyze\":{\"titleZh\":\"短篇拆文\",\"summaryZh\":\"拆解爆款短篇的故事核、结构、情感线和反转，报告落盘到拆文库供写作调用\",\"status\":\"inferred\"},\"mma-story-short-scan\":{\"titleZh\":\"短篇扫榜\",\"summaryZh\":\"分析知乎盐言、七猫、黑岩、点众等平台的短篇热门数据，捕捉风口题材\",\"status\":\"inferred\"},\"mma-story-short-write\":{\"titleZh\":\"短篇网文写作\",\"summaryZh\":\"辅助短篇小说创作，从构思到成稿，重点抓情绪拉扯和节奏\",\"status\":\"inferred\"},\"mma-tech-route-maker\":{\"titleZh\":\"技术路线图生成\",\"summaryZh\":\"把素材做成证据可溯的可编辑技术路线图，可导出 PPTX、SVG、Draw.io 等格式。\",\"descriptionZh\":\"为研究和工程项目创建有证据支撑、可编辑的技术路线图。当用户要求绘制、生成、可视化、渲染、导出或修改技术路线图、研究路线、论文方法框架、发表用图、开题路线、工程系统路线、软件或 agent 工作流、流水线、架构路线图、流程图，或可编辑的 PPTX/SVG/Draw.io/Mermaid/HTML 图，或可复制的 Draw.io XML 代码时使用。支持用户提出路线图需求时的隐式调用，以及用 $tech-route-maker 的显式调用。\",\"status\":\"inferred\"},\"mma-tikz-scientific-figures\":{\"titleZh\":\"TikZ 科研插图\",\"summaryZh\":\"用 TikZ 画发表级科研图与示意图，输出 SVG 加 PNG 和 .tex 源码。\",\"descriptionZh\":\"用 TikZ/PGFPlots 创建发表级科学图表和示意图，输出为 SVG + PNG（PDF 只作编译中间产物，不是交付物）。当用户想要论文/学位论文/报告用的插图，数据图（折线、散点、柱状、误差棒、热力图、对数坐标轴），电路图，流程图或框图，受力/几何示意图，生物图（免疫荧光/组织、细胞、信号通路、基因或质粒图谱），CS/ML 图（神经网络、系统架构、有限状态机、树、图），或分子结构时使用——尤其是当他们提到 TikZ、PGFPlots、circuitikz、LaTeX 插图、可复现/矢量/发表级图表，或编辑已有的 .tex 插图时。产出用户可再次编辑的可复现 .tex 和数据来源。\",\"status\":\"inferred\"},\"mml-math-modeling-paper\":{\"titleZh\":\"数模论文写作\",\"summaryZh\":\"数学建模竞赛论文写作全流程，覆盖 CUMCM 与 MCM/ICM，可接解题草稿续写。\",\"status\":\"inferred\"},\"mml-math-modeling-solver\":{\"titleZh\":\"数模竞赛解题\",\"summaryZh\":\"数学建模竞赛解题，覆盖 CUMCM 与 MCM/ICM，附 Python 和 MATLAB 代码模板。\",\"status\":\"inferred\"},\"mmr-mathmodel-skill\":{\"titleZh\":\"竞赛流程插件\",\"summaryZh\":\"mathmodel-skill 竞赛工作流的插件垫片，覆盖 CUMCM、MCM/ICM 和电工杯。\",\"descriptionZh\":\"mathmodel-skill 竞赛工作流的插件垫片。当 Codex 为 CUMCM、MCM/ICM 或电工杯建模竞赛任务调用此插件时使用，包括选题、建模、稳健性、竞赛论文写作、合规或最终提交审查。不要用于通用数据分析或非竞赛论文审阅。\",\"status\":\"inferred\"},\"mmx-math-modeling\":{\"titleZh\":\"数学建模全流程\",\"summaryZh\":\"数学建模三阶段流程，可单独执行任一角色，关键节点用 Subagent 质检，默认只开质检。\",\"status\":\"inferred\"},\"mmy-mathodology-agent-pipeline\":{\"titleZh\":\"建模流程规划\",\"summaryZh\":\"规划建模解法、选择下一步有用的工作，或向专家交代任务。\",\"descriptionZh\":\"在规划建模解法、选择下一步有用的工作或向专家交代任务时使用。\",\"status\":\"inferred\"},\"mmy-mathodology-award-gates\":{\"titleZh\":\"建模成果审查\",\"summaryZh\":\"审查数学有效性、证据、可复现性、图表和投稿草稿。\",\"descriptionZh\":\"在审查数学有效性、证据、可复现性、图表或投稿草稿时使用。\",\"status\":\"inferred\"},\"mmy-mathodology-dev-test-release\":{\"titleZh\":\"技能仓库维护\",\"summaryZh\":\"检查技能元数据、引用和仓库边界，或准备用户明确要求的技能发布。\",\"descriptionZh\":\"在检查技能元数据、引用或仓库边界，或准备用户明确要求的技能发布时使用。\",\"status\":\"inferred\"},\"mmy-mathodology-evidence-search\":{\"titleZh\":\"文献证据检索\",\"summaryZh\":\"查找文献、数据集、领域事实、引用信息或有许可的图片参考。\",\"descriptionZh\":\"在查找文献、数据集、领域事实、引用信息或有许可的图片参考时使用。\",\"status\":\"inferred\"},\"mmy-mathodology-figure-presets\":{\"titleZh\":\"科研配图预设\",\"summaryZh\":\"挑选、设计、生成或检查科研图表、复杂建模图和 image2 辅助图。\",\"descriptionZh\":\"在挑选、设计、生成或审查科研图表、复杂建模图、论文插图或 image2 辅助视觉素材时使用。\",\"status\":\"inferred\"},\"mmy-mathodology-project-orientation\":{\"titleZh\":\"仓库边界判定\",\"summaryZh\":\"维护这个纯技能仓库，或判断某项改动是否属于此处。\",\"descriptionZh\":\"在维护这个纯技能仓库或判断某项改动是否属于此处时使用。\",\"status\":\"inferred\"},\"mmy-mathodology-skill-authoring\":{\"titleZh\":\"技能编写规范\",\"summaryZh\":\"新增、修改或审阅技能、角色提示词和技能元数据。\",\"descriptionZh\":\"在新增、编辑或审查技能、角色提示词或技能元数据时使用。\",\"status\":\"inferred\"},\"mmy-mathodology-whole-project\":{\"titleZh\":\"技能包使用与维护\",\"summaryZh\":\"开始建模任务，或安装、备份和维护这套技能包。\",\"descriptionZh\":\"在开始建模任务，或安装、备份或维护这套技能包时使用。\",\"status\":\"inferred\"},\"mmy-mathodology-workbench\":{\"titleZh\":\"竞赛工作台\",\"summaryZh\":\"搭建竞赛工作区、记录实验，保持论文数字、图表和 LaTeX 与结果一致，或安装钩子。\",\"descriptionZh\":\"在搭建、运行或检查竞赛工作区，记录实验，保持论文数字、图表和 LaTeX 与结果一致，或安装 Mathodology 钩子时使用。\",\"status\":\"inferred\"},\"mmz-code-reviewer\":{\"titleZh\":\"代码审核分流\",\"summaryZh\":\"判断建模代码是 Python 还是 MATLAB/北太天元，按审核契约转交对应技能。\",\"descriptionZh\":\"检测已批准的建模代码是 Python 还是 MATLAB/北太天元，并按照紧凑的命名检查审核契约，将其转交给对应的审核技能。\",\"status\":\"inferred\"},\"mmz-completeness-auditor\":{\"titleZh\":\"完备性审计\",\"summaryZh\":\"审计当前档位要求的语义证据是否存在且为最新，不强制每个技能产出冗长产物。\",\"descriptionZh\":\"审计当前 lean 或 submission 档位所要求的语义证据是否存在且为最新，而不要求每个技能对应一份冗长产物，也不要求任意数量的通过条目。\",\"status\":\"inferred\"},\"mmz-consistency-auditor\":{\"titleZh\":\"一致性审计\",\"summaryZh\":\"对建模产物做局部或最终跨媒介一致性检查，比对数字、符号、参数、决策、文件与论文表述。\",\"descriptionZh\":\"对数学建模产物执行限定范围的或最终的跨媒介一致性检查，比对规范数字、符号、参数、决策、文件和论文表述，同时对低风险改动不做全工作区审计。\",\"status\":\"inferred\"},\"mmz-data-auditor-cleaner\":{\"titleZh\":\"数据审计与清洗\",\"summaryZh\":\"把赛题附件映射到子问题，审计清洗原始数据，输出含质量、覆盖、失衡与集中度的数据画像。\",\"descriptionZh\":\"把竞赛附件映射到各子问题，审计并清洗原始数据，输出一份可复用的数据画像，包含质量、覆盖度、失衡、集中度以及方法就绪度的证据，供下游风险筛查使用。\",\"status\":\"inferred\"},\"mmz-decision-prompt-builder\":{\"titleZh\":\"决策卡片生成\",\"summaryZh\":\"在方法筛选前、有效实验后或结论冻结前生成一张紧凑选择卡，让人选择权衡。\",\"descriptionZh\":\"在真正的数学建模判断点生成一张紧凑的选择卡。在方法筛选之前、一次有意义的实验之后，或最终结论与冻结批准之前使用，让人来选择权衡，由 AI 处理机械性后果。\",\"status\":\"inferred\"},\"mmz-figure-table-planner\":{\"titleZh\":\"图表规划\",\"summaryZh\":\"规划支撑已核实建模决策与结论所需的最小图表集合，涵盖诊断、对比、正文与附录图。\",\"descriptionZh\":\"规划支持已核实的数学建模决策与结论所需的最小图表集合，含诊断图、对比图、论文正文图和附录图表。\",\"status\":\"inferred\"},\"mmz-final-method-explainer\":{\"titleZh\":\"最终方法说明\",\"summaryZh\":\"依据方法卡、决策台账、代码计划、最终结果与稳健性证据，写子问题的最终方法说明。\",\"descriptionZh\":\"依据方法卡、人工决策台账、代码计划、最终结果和稳健性证据，为一个可提交的子问题构建权威的最终方法说明。\",\"status\":\"inferred\"},\"mmz-math-figure-generator\":{\"titleZh\":\"建模图生成\",\"summaryZh\":\"按已批准的图表计划与统一视觉体系，从已保存证据生成出版级建模图并核验渲染。\",\"descriptionZh\":\"从已保存的证据出发，使用已批准的图表计划、源数据、结论、图型和统一的视觉体系，生成出版级数学建模图并核验渲染结果。\",\"status\":\"inferred\"},\"mmz-matlab-code-reviewer\":{\"titleZh\":\"MATLAB 代码审核\",\"summaryZh\":\"审核运行并验证已批准的 MATLAB/北太天元建模代码，保存一份 JSON 审核。\",\"descriptionZh\":\"对照代码计划、数据契约、方法决策、兼容性约束和实验输出，审核、运行、调试并验证已批准的 MATLAB 或北太天元建模代码，保存一份紧凑的 JSON 审核。\",\"status\":\"inferred\"},\"mmz-matlab-model-code-generator\":{\"titleZh\":\"MATLAB 代码生成\",\"summaryZh\":\"为主方法与可用基线生成并运行 MATLAB/北太天元代码，产出紧凑实验产物与运行摘要。\",\"descriptionZh\":\"为人工批准的主方法和可用基线生成并运行最小可复现的 MATLAB 或北太天元兼容代码，产出紧凑的实验产物和规范的运行摘要。\",\"status\":\"inferred\"},\"mmz-method-selector\":{\"titleZh\":\"方法选型\",\"summaryZh\":\"为建模子问题建立方法候选清单并做风险筛查，给出主候选、可用基线与至多一个条件备选。\",\"descriptionZh\":\"为一个数学建模子问题构建并风险筛查一份紧凑的、按角色划分的方法候选清单。在问题界定和数据剖析之后、模型代码生成之前使用，提出一个主候选、一个可用基线和至多一个条件备选，不填充候选池。\",\"status\":\"inferred\"},\"mmz-model-assumptions-builder\":{\"titleZh\":\"模型假设维护\",\"summaryZh\":\"从问题框架、方法卡、数据画像与风险探查中提取维护模型假设，必要性判断留给人工建模者。\",\"descriptionZh\":\"从问题框架、在用方法卡、数据画像和风险探查中提取并维护全局的以及方法专属的数学建模假设，同时把必要性和影响判断留给人工建模者。\",\"status\":\"inferred\"},\"mmz-model-code-analyzer\":{\"titleZh\":\"实现契约分析\",\"summaryZh\":\"把人工批准的主方法与基线转成语言中立的实现与实验契约，在代码生成前使用。\",\"descriptionZh\":\"把人工批准的主方法和可用基线转译为一份最小、语言中立的实现与实验契约。在 G2.5 和数据就绪之后、Python 或 MATLAB 代码生成之前使用。\",\"status\":\"inferred\"},\"mmz-modeler-decision-logger\":{\"titleZh\":\"决策台账记录\",\"summaryZh\":\"把人工建模者的选择与理由原样追加到子问题唯一的 JSONL 决策台账，不自行提出决策。\",\"descriptionZh\":\"把人工建模者的选择和理由如实追加到每个子问题唯一的一份 JSONL 决策台账中。用于选择卡得到回答之后，或迁移旧的决策产物时；绝不自行提出或改进决策。\",\"status\":\"inferred\"},\"mmz-paper-polisher\":{\"titleZh\":\"论文润色\",\"summaryZh\":\"润色建模论文草稿的语法、清晰度、公式一致性、措辞分寸、过度断言与竞赛格式合规。\",\"descriptionZh\":\"润色数学建模论文草稿的语法、清晰度、公式一致性、措辞分寸、过度断言检测和竞赛格式合规性。在 paper-section-writer 完成章节草稿之后使用。\",\"status\":\"inferred\"},\"mmz-paper-section-writer\":{\"titleZh\":\"论文章节撰写\",\"summaryZh\":\"依据已批准的解决方案包、冻结数字、决策台账与已核实图表，撰写可提交的建模论文章节。\",\"descriptionZh\":\"依据已批准的解决方案包、冻结的数字、人工决策台账和已核实的图表，撰写可提交的数学建模论文章节，不去翻找零散的探索性输出，也不编造解读。\",\"status\":\"inferred\"},\"mmz-problem-classifier\":{\"titleZh\":\"子问题分类\",\"summaryZh\":\"按所需输出与结构对已解析的建模子问题分类，把含糊的界定取舍交给人工，并记录主次任务类型。\",\"descriptionZh\":\"按所需输出和结构对每个已解析的数学建模子问题进行分类，把含糊的界定取舍摆出来供人工选择，记录主要和次要任务类型，不选择算法。\",\"status\":\"inferred\"},\"mmz-problem-parser\":{\"titleZh\":\"赛题解析\",\"summaryZh\":\"在方法选择前，把建模问题解析为目标、对象、数据、约束、输出、子问题与人工确认的成功标准。\",\"descriptionZh\":\"在任何方法选择之前，把一个数学建模问题解析为目标、对象、数据、约束、输出、子问题、依赖关系、变量、关系以及人工确认的成功标准。\",\"status\":\"inferred\"},\"mmz-python-code-reviewer\":{\"titleZh\":\"Python 代码审核\",\"summaryZh\":\"审核运行并验证已批准的 Python 建模代码，保存一份 JSON 审核。\",\"descriptionZh\":\"对照代码计划、数据契约、方法决策、风险条件和实验输出，审核、运行、调试并验证已批准的 Python 建模代码，保存一份紧凑的 JSON 审核。\",\"status\":\"inferred\"},\"mmz-python-model-code-generator\":{\"titleZh\":\"Python 代码生成\",\"summaryZh\":\"为主方法与可用基线生成并运行 Python 建模代码，产出紧凑实验产物与运行摘要。\",\"descriptionZh\":\"为人工批准的主方法和可用基线生成并运行最小可复现的 Python 建模代码，保存紧凑的实验产物和规范的运行摘要。\",\"status\":\"inferred\"},\"mmz-quality-assurance-auditor\":{\"titleZh\":\"提交级质量审计\",\"summaryZh\":\"在一致性与完备性审计通过后，对流程完整性、证据质量、反伪造与参赛就绪度做最终提交级审计。\",\"descriptionZh\":\"在一致性审计和完备性审计通过之后，对数学建模工作流的完整性、证据质量、反伪造、论文连贯性、图表、参考文献和参赛就绪度执行最终的提交级审计。\",\"status\":\"inferred\"},\"mmz-reference-manager\":{\"titleZh\":\"参考文献管理\",\"summaryZh\":\"管理并核实建模竞赛论文的参考文献，生成 BibTeX 条目并检查引用完整性。\",\"descriptionZh\":\"管理和核实数学建模竞赛论文的参考文献，生成 BibTeX 条目，检查引用完整性，并确保所有参考文献都能追溯到真实来源。\",\"status\":\"inferred\"},\"mmz-related-paper-analyzer\":{\"titleZh\":\"相关论文分析\",\"summaryZh\":\"收集并分析相关论文、报告与参考方法，为方法选择提供依据，不伪造文献也不盲目照抄模型。\",\"descriptionZh\":\"收集并分析相关论文、报告和参考方法，为方法选择提供依据，不伪造参考文献，也不盲目照抄模型。\",\"status\":\"inferred\"},\"mmz-result-report-generator\":{\"titleZh\":\"结果报告生成\",\"summaryZh\":\"汇总建模实验证据，比较已批准的主方法与可用基线，标出回退触发条件，产出决策点或最终报告。\",\"descriptionZh\":\"汇总建模实验证据，把已批准的主方法与可用基线做比较，标出回退触发条件，产出决策点报告或最终报告，不生成例行的逐轮文字。\",\"status\":\"inferred\"},\"mmz-robustness-checker\":{\"titleZh\":\"稳健性检查\",\"summaryZh\":\"为已批准的模型设计并运行面向风险的稳健性、灵敏度、误差与基线检查，输出紧凑机器证据。\",\"descriptionZh\":\"为已批准的数学模型设计并运行面向风险的稳健性、灵敏度、误差和基线检查，在 lean 模式下输出紧凑的机器证据，在 submission 模式下输出最终报告。\",\"status\":\"inferred\"},\"mmz-solution-package-builder\":{\"titleZh\":\"解决方案包组装\",\"summaryZh\":\"汇总最终方法、结果、稳健性、图表与人工决策产物，组装可提交写作包并冻结数值结论。\",\"descriptionZh\":\"从最终方法、结果、稳健性、图表和人工决策产物组装一份可提交的写作包，然后带出处冻结已批准的数值结论。\",\"status\":\"inferred\"},\"mmz-submission-packager\":{\"titleZh\":\"提交材料打包\",\"summaryZh\":\"把 G6 批准的建模论文与其代码、数据、结果和图表打包，不改变其行为也不改动工作区。\",\"descriptionZh\":\"把 G6 批准的数学建模论文及其确切的配套代码、数据、结果和图表打包，不改变它们的行为，也不改动工作区。\",\"status\":\"inferred\"},\"mmz-symbol-table-builder\":{\"titleZh\":\"符号表维护\",\"summaryZh\":\"从问题框架与在用方法卡建立并维护全局数学符号与单位表，在代码或论文前解决跨子问题冲突。\",\"descriptionZh\":\"从问题框架和在用方法卡建立并维护一份全局的数学符号与单位表，在写代码或写论文之前解决跨子问题的冲突。\",\"status\":\"inferred\"},\"modsearch\":{\"titleZh\":\"外部搜索与抓页\",\"summaryZh\":\"给没有原生联网能力的模型提供网页搜索、X 搜索和抓页，走 modsearch CLI\",\"descriptionZh\":\"面向没有原生联网能力的模型的插件式网页搜索、X（Twitter）搜索和页面抓取。凡是任务需要最新信息、外部事实、来源链接、X 上的帖子或某个具体 URL 的内容，而当前模型或运行环境没有原生搜索或抓取工具时都可以使用。它运行 modsearch CLI，返回结构化的 JSON 证据。用户询问如何安装或配置 modsearch，或想切换引擎、添加密钥时也使用本技能。\",\"status\":\"inferred\"},\"playwright-cli\":{\"titleZh\":\"浏览器自动化测试\",\"summaryZh\":\"自动化浏览器交互、测试网页，并处理 Playwright 测试\",\"descriptionZh\":\"自动化浏览器交互、测试网页，并使用 Playwright 测试。\",\"status\":\"inferred\"},\"playwright-component-testing\":{\"titleZh\":\"组件测试搭建\",\"summaryZh\":\"用 mount fixture 做 React/Vue 组件隔离测试，无需专用测试运行时\",\"descriptionZh\":\"用 story gallery 搭建 Playwright 组件测试：脚手架生成 story 和一个由内置 mount fixture 驱动的 gallery 开发页，不需要专门的组件测试运行时。当被要求用 Playwright 隔离测试 React 或 Vue 组件，或从 @playwright/experimental-ct-react / -vue 迁移时使用。\",\"status\":\"inferred\"},\"playwright-trace\":{\"titleZh\":\"测试追踪文件查看\",\"summaryZh\":\"从命令行查看 Playwright trace 的动作、请求、控制台、错误、快照和截图\",\"descriptionZh\":\"从命令行检查 Playwright trace 文件：列出动作，查看请求、控制台、错误、快照和截图。\",\"status\":\"inferred\"}}"),
        })
      },
    }
  },
})
