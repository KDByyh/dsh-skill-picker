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
 *          locked: null | { level, described } }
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
  search: '筛选技能',
  loading: '正在读取技能目录…',
  listEmpty: '当前会话没有可列出的技能。',
  empty: '没有匹配的技能。',
  saving: '保存中…',
  retry: '重试',
  close: '关闭',
  locked: '本会话已锁定',
  lockedDetail: '当前会话的目录已经按锁定时的选择生成，改档或改勾选只作用于此目录新建的会话。',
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
.dsh-sp .sp-body { display: flex; flex-direction: column; flex: 1 1 auto; gap: 10px; min-height: 0; }
.dsh-sp .sp-controls { display: flex; flex-direction: column; gap: 8px; }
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
.dsh-sp .sp-row { display: flex; align-items: center; gap: 8px; min-height: 36px; padding: 3px 7px; box-sizing: border-box; border-radius: 7px; }
.dsh-sp label.sp-row { cursor: pointer; }
.dsh-sp .sp-row:is(:hover, :focus-within) { background: var(--sp-raised); }
.dsh-sp .sp-check { flex: none; width: 16px; height: 16px; margin: 0; accent-color: var(--sp-brand); cursor: inherit; }
.dsh-sp .sp-name { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 12px ui-monospace, monospace; }
.dsh-sp .sp-pill { flex: none; padding: 2px 7px; border-radius: 999px; background: var(--sp-raised); color: var(--sp-muted); font-size: 11px; white-space: nowrap; }
.dsh-sp .sp-pill[data-described='true'] { background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 12%, transparent); color: var(--sp-text); }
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
.dsh-sp .sp-group-title { margin: 0; padding: 7px; color: var(--sp-muted); font-size: 12px; }
.dsh-sp .sp-group-rows { margin: 0; padding: 0; list-style: none; }
.dsh-sp .sp-row.sp-bilingual { align-items: flex-start; padding-block: 7px; }
.dsh-sp .sp-bilingual .sp-check { margin-block-start: 2px; }
.dsh-sp .sp-row-copy { display: flex; flex: 1 1 0; flex-direction: column; min-width: 0; gap: 2px; }
.dsh-sp .sp-row-copy .sp-name { flex: none; white-space: normal; overflow-wrap: anywhere; }
.dsh-sp .sp-cn { overflow-wrap: anywhere; color: var(--sp-text); font-weight: 600; }
.dsh-sp .sp-original, .dsh-sp .sp-summary { color: var(--sp-muted); }
.dsh-sp .sp-summary {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
  font-size: 12px;
}
@media (prefers-reduced-motion: reduce) {
  .dsh-sp .sp-system-fold, .dsh-sp .sp-switch-track::after { transition: none; }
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
 * Split skills into the always-visible extension group and the foldable
 * low-level group, filtered by one query.
 *
 * A dictionary entry's exact `group` wins; the prefix list is the fallback; an
 * unknown skill is user-facing. Rows keep the original `skill`, so selection,
 * saving and counting never depend on the display dictionary.
 *
 * @param skills - `{ name, description }` rows from the Host.
 * @param query - raw search text; matches name, description, title, summary and aliases.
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
    const fields = [skill.name, skill.description, meta?.titleZh, meta?.summaryZh, ...(Array.isArray(meta?.aliases) ? meta.aliases : [])]
    if (needle !== '' && !fields.some(value => typeof value === 'string' && searchKey(value).includes(needle))) continue
    const row = { skill, titleZh: meta?.titleZh, summaryZh: meta?.summaryZh }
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

    const save = React.useCallback((next) => {
      if (typeof sessionId !== 'string' || !hasCwd || state === null) return
      editRef.current += 1
      desiredRef.current = next
      failedRef.current = null
      preferenceRef.current = next
      setError(null)
      setErrorKind(null)
      setState(previous => (previous === null ? previous : { ...previous, preference: next }))
      void drain()
    }, [sessionId, hasCwd, state, drain])

    const retry = React.useCallback(() => {
      if (state === null || errorKind === 'load') {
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
    const chipLabel = typeof sessionId !== 'string'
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
    // The switch is the only control for the fold; `inert` keeps the collapsed
    // rows out of the tab order, which `aria-hidden` alone cannot do.
    const systemControl = loaded && groups.systemTotal > 0 && h('div', { className: 'sp-system-control' },
      h('button', {
        type: 'button',
        className: 'sp-system-switch',
        role: 'switch',
        'aria-checked': showSystem,
        'aria-controls': systemId,
        'aria-describedby': `${systemId}-hint`,
        onClick: () => setShowSystem(on => !on),
      },
        h('span', null, TEXT.systemSwitch),
        h('span', { className: 'sp-switch-track', 'aria-hidden': true }),
      ),
      h('p', { id: `${systemId}-hint`, className: 'sp-hint', role: 'status' }, systemHint),
    )

    function renderRow({ skill, titleZh, summaryZh }) {
      const checked = selected.has(skill.name)
      const editable = canEdit && isEntry
      const describedHere = skill.description !== '' &&
        (preference.level === 'full' || (isEntry && checked))
      const summary = summaryZh || skill.description
      return h('li', { key: skill.name },
        h(editable ? 'label' : 'div', { className: 'sp-row sp-bilingual' },
          editable && h('input', {
            type: 'checkbox',
            className: 'sp-check',
            checked,
            'aria-label': titleZh ? `${titleZh}（${skill.name}）` : skill.name,
            onChange: event => {
              const current = preferenceRef.current
              save({
                level: current.level,
                described: setDescribed(current.described, skill.name, event.target.checked),
              })
            },
          }),
          h('span', { className: 'sp-row-copy' },
            titleZh && h('strong', { className: 'sp-cn', lang: 'zh-CN' }, titleZh),
            h('span', { className: titleZh ? 'sp-name sp-original' : 'sp-name', title: skill.name }, skill.name),
            summary && h('span', { className: 'sp-summary', title: summary }, summary),
          ),
          h('span', { className: 'sp-pill', 'data-described': describedHere },
            describedHere ? TEXT.described : TEXT.noDescription),
        ),
      )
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
            h('strong', null, `${TEXT.locked}（${TEXT.levels[locked.level]?.label ?? locked.level}）`),
            h('p', null, '修改仅影响此目录的新会话。'))
          : canEdit && h('p', { className: 'sp-hint' }, '首次生成目录前，修改对本会话生效。'),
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
        h('p', { className: 'sp-hint' }, TEXT.levels[preference.level].hint,
          !isEntry && '。切回「仅入口」可继续使用原有勾选。'),
        h('input', {
          type: 'search',
          className: 'sp-search',
          value: query,
          placeholder: TEXT.search,
          'aria-label': TEXT.search,
          disabled: !canEdit,
          onChange: event => setQuery(event.target.value),
        }),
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
          errorKind === 'save' ? '保存未确认，已显示上次确认的设置。' : TEXT.loadFailed),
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
          skillsZh: JSON.parse("{\"mma-contest-orchestrator\":{\"titleZh\":\"数学建模竞赛主控\",\"summaryZh\":\"从选题、建模、求解到论文与评审的竞赛全流程。\",\"aliases\":[\"数学建模\",\"竞赛\",\"美赛\",\"国赛\"]},\"mma-story\":{\"titleZh\":\"网文写作工具箱\",\"summaryZh\":\"按需求路由到写作、拆解、审稿等网文技能。\",\"aliases\":[\"小说\",\"网文\",\"写作\"]},\"office\":{\"titleZh\":\"办公文档处理\",\"summaryZh\":\"创建或编辑 Word、Excel、PPT，并查看 PDF。\",\"aliases\":[\"表格\",\"幻灯片\",\"文档\",\"PDF\"],\"group\":\"extension\"},\"ppt-master\":{\"titleZh\":\"演示文稿制作\",\"summaryZh\":\"生成可编辑的 PPTX，或重建、美化现有幻灯片。\",\"aliases\":[\"PPT\",\"幻灯片\",\"课件\"],\"group\":\"extension\"},\"dsh-doc\":{\"titleZh\":\"DSH 使用与插件文档\",\"summaryZh\":\"查询 DSH 功能、设置和插件开发文档。\",\"aliases\":[\"插件\",\"文档\",\"harness\"],\"group\":\"extension\"},\"mma-web-access\":{\"titleZh\":\"联网与网页操作\",\"summaryZh\":\"搜索、抓取网页，处理需要登录的站点。\",\"aliases\":[\"搜索\",\"抓取\",\"登录\",\"浏览器\"],\"group\":\"extension\"},\"humanizer\":{\"titleZh\":\"写作去 AI 腔\",\"summaryZh\":\"改写文本，去掉模板腔和 AI 写作痕迹。\",\"aliases\":[\"去AI味\",\"改写\",\"润色\"],\"group\":\"extension\"},\"video-notes\":{\"titleZh\":\"视频笔记\",\"summaryZh\":\"把视频链接转成带关键截图的 Markdown 总结。\",\"aliases\":[\"视频总结\",\"BV\",\"b站\"],\"group\":\"extension\"},\"grill-me\":{\"titleZh\":\"方案拷问\",\"summaryZh\":\"连环追问，把方案里没想清的分支问明白。\",\"aliases\":[\"拷问\",\"追问\",\"压力测试\"],\"group\":\"extension\"},\"mmz-workflow-orchestrator\":{\"titleZh\":\"建模工作流编排\",\"summaryZh\":\"检查建模工作区状态，判断阶段并给出下一步动作。\",\"aliases\":[\"建模流程\",\"进度\",\"下一步\"],\"group\":\"extension\"},\"diagnose-windows-sandbox-acl\":{\"titleZh\":\"Windows 沙箱权限诊断\",\"summaryZh\":\"排查目录读写失败是否由 Windows 文件权限引起。\",\"aliases\":[\"ACL\",\"权限不足\",\"拒绝访问\"],\"group\":\"system\"},\"mma-skill-audit-cleanup\":{\"titleZh\":\"技能库审计清理\",\"summaryZh\":\"按真实使用记录盘点技能，产出归档与清理建议。\",\"aliases\":[\"技能清理\",\"技能盘点\",\"技能太多\"],\"group\":\"system\"},\"office-docx\":{\"titleZh\":\"Word 文档\",\"summaryZh\":\"生成或修改 docx 文档，排版正文与标题。\",\"aliases\":[\"Word\",\"docx\"],\"group\":\"system\"},\"office-pptx\":{\"titleZh\":\"PPT 演示文稿\",\"summaryZh\":\"生成或修改 pptx 幻灯片与版式。\",\"aliases\":[\"PPTX\",\"演示稿\"],\"group\":\"system\"},\"office-xlsx\":{\"titleZh\":\"Excel 表格\",\"summaryZh\":\"生成或修改 xlsx 表格、公式与图表。\",\"aliases\":[\"Excel\",\"xlsx\"],\"group\":\"system\"},\"mma-story-long-write\":{\"titleZh\":\"长篇续写\",\"summaryZh\":\"按设定和大纲续写长篇小说章节。\",\"aliases\":[\"长篇\",\"续写\"],\"group\":\"system\"},\"mma-story-long-analyze\":{\"titleZh\":\"长篇拆解\",\"summaryZh\":\"拆解长篇小说的结构、节奏和人物线。\",\"aliases\":[\"拆书\",\"长篇分析\"],\"group\":\"system\"}}"),
        })
      },
    }
  },
})
