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
  cwdMissing: '还没取到当前会话的工作目录，无法读取或保存这个目录的选择。',
  loadFailed: '读取失败',
  saveFailed: '保存失败',
  notSaved: '未保存',
  chars: '字符',
  tokens: 'tok',
}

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
    const buttonRef = React.useRef(null)
    const panelRef = React.useRef(null)
    const wasOpenRef = React.useRef(false)
    const epochRef = React.useRef(0)
    const loadAbortRef = React.useRef(null)
    const saveAbortRef = React.useRef(null)
    const confirmedRef = React.useRef(null)
    const preferenceRef = React.useRef({ level: 'entry', described: [] })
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
      setError(null)
      setErrorKind(null)
      try {
        const response = await fetchImpl(url, { headers: { accept: 'application/json' }, signal: controller.signal })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const next = normalizeState(await response.json())
        if (epoch !== epochRef.current || controller.signal.aborted) return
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
      const element = buttonRef.current
      const win = getWindow()
      if (element === null || element === undefined || win === undefined) {
        setOpen(true)
        if (!savingRef.current) void loadState(true)
        return
      }
      const rect = element.getBoundingClientRect()
      setAnchor(panelAnchor(rect, { width: win.innerWidth, height: win.innerHeight }))
      setOpen(true)
      if (!savingRef.current) void loadState(true)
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

    const filter = query.trim().toLowerCase()
    const visible = filter === ''
      ? skills
      : skills.filter(skill => skill.name.toLowerCase().includes(filter) || skill.description.toLowerCase().includes(filter))
    const loaded = state !== null
    const canEdit = loaded && hasCwd

    const panel = h('div', {
      ref: panelRef,
      role: 'dialog',
      'aria-label': TEXT.title,
      'aria-modal': 'false',
      style: panelStyle(anchor),
    }, [
      h('div', { key: 'head', style: headStyle }, [
        h('div', { key: 'titles', style: { display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 } }, [
          h('span', { key: 't', style: titleStyle }, TEXT.title),
          h('span', { key: 's', style: hintStyle }, TEXT.subtitle),
        ]),
        h('button', {
          key: 'x',
          type: 'button',
          'aria-label': TEXT.close,
          onClick: () => setOpen(false),
          style: closeStyle,
        }, '×'),
      ]),
      h('div', { key: 'body', style: bodyStyle }, [
        h('div', { key: 'safe', style: safeStyle }, TEXT.noDisable),
        !hasCwd
          ? h('div', { key: 'nocwd', style: lockStyle }, TEXT.cwdMissing)
          : locked === null
            ? null
            : h('div', { key: 'lock', style: lockStyle }, [
              h('strong', { key: 'a' }, `${TEXT.locked}（${TEXT.levels[locked.level]?.label ?? locked.level}）`),
              h('div', { key: 'b', style: { marginTop: '3px' } }, TEXT.lockedDetail),
              preference.level === locked.level
                ? null
                : h('div', { key: 'c', style: { marginTop: '3px' } },
                  `待此目录的新会话生效：${TEXT.levels[preference.level]?.label ?? preference.level}`),
            ]),
        h('div', { key: 'levels', role: 'radiogroup', 'aria-label': '技能描述档位', style: levelRowStyle }, LEVELS.map(level => h('label', {
          key: level,
          style: levelChoiceStyle(preference.level === level),
          title: TEXT.levels[level].hint,
        }, [
          h('input', {
            key: 'r',
            type: 'radio',
            name: `skill-picker-level-${sessionId}`,
            checked: preference.level === level,
            disabled: !canEdit,
            onChange: () => {
              const current = preferenceRef.current
              save({ level, described: current.described })
            },
            style: radioStyle,
          }),
          h('span', { key: 'l', style: levelLabelStyle }, TEXT.levels[level].label),
        ]))),
        h('div', { key: 'levelHint', style: levelHintLineStyle }, TEXT.levels[preference.level].hint),
        h('div', { key: 'editHint', style: editHintStyle }, TEXT.editHint),
        h('input', {
          key: 'q',
          type: 'search',
          value: query,
          placeholder: TEXT.search,
          autoFocus: true,
          disabled: !canEdit,
          onChange: event => setQuery(event.target.value),
          style: searchStyle,
        }),
        h('div', { key: 'list', style: listStyle }, !loaded
          ? error !== null
            ? h('div', { key: 'loaderr', style: hintStyle }, `${TEXT.loadFailed}: ${error}`)
            : h('div', { key: 'loading', style: hintStyle }, hasCwd ? TEXT.loading : TEXT.cwdMissing)
          : skills.length === 0
            ? h('div', { key: 'none', style: hintStyle }, TEXT.listEmpty)
            : visible.length === 0
              ? h('div', { key: 'nomatch', style: hintStyle }, TEXT.empty)
              : visible.map(skill => h('label', {
                key: skill.name,
                style: rowStyle(preference.level),
                title: skill.description === '' ? skill.name : skill.description,
              }, [
                h('input', {
                  key: 'c',
                  type: 'checkbox',
                  disabled: !canEdit || preference.level !== 'entry',
                  checked: preference.described.includes(skill.name),
                  'aria-label': skill.name,
                  onChange: event => {
                    const current = preferenceRef.current
                    save({
                      level: current.level,
                      described: setDescribed(current.described, skill.name, event.target.checked),
                    })
                  },
                }),
                h('span', { key: 'n', style: nameStyle }, skill.name),
                preference.described.includes(skill.name)
                  ? h('span', { key: 'd', style: badgeStyle }, TEXT.described)
                  : skill.description === ''
                    ? h('span', { key: 'nd', style: hintStyle }, TEXT.noDescription)
                    : null,
              ]))),
      ]),
      h('div', { key: 'foot', style: footStyle }, [
        error === null
          ? null
          : h('span', { key: 'e', style: errorStyle, title: error }, `${errorKind === 'load' ? TEXT.loadFailed : TEXT.saveFailed}: ${error}`),
        error === null
          ? null
          : h('button', { key: 'r', type: 'button', onClick: retry, style: retryStyle }, TEXT.retry),
        busy ? h('span', { key: 'b', style: hintStyle }, TEXT.saving) : null,
        h('span', { key: 's', style: { marginLeft: 'auto', ...hintStyle } },
          `${estimateChars(skills, preference.level, preference.described)} ${TEXT.chars} · ≈${estimateTokens(estimateChars(skills, preference.level, preference.described))} ${TEXT.tokens}`),
      ]),
    ])

    const document0 = getDocument()
    if (document0 === undefined) return button
    return h(React.Fragment, null, button, createPortal(panel, document0.body))
  }
}

// --- presentation -----------------------------------------------------------
// Theme tokens come from @deepseek-ai/dsh-client-ui-theme; fallbacks keep the
// control readable if a token is renamed.

const BORDER = 'var(--dsw-alias-border-l1, rgba(127,127,127,.25))'
const OVERLAY = 'var(--dsw-alias-bg-overlay, #fff)'
const LABEL = 'var(--dsw-alias-label-primary, currentColor)'
const MUTED = 'var(--dsw-alias-label-secondary, rgba(127,127,127,.9))'
const BRAND = 'var(--dsw-alias-brand-primary, #3b82f6)'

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
  const width = Math.min(360, Math.max(240, viewport.width - 16))
  const left = Math.max(margin, Math.min(rect.left, viewport.width - width - margin))
  const spaceAbove = rect.top - gap - margin
  const spaceBelow = viewport.height - rect.bottom - gap - margin
  const below = spaceAbove < 320 && spaceBelow > spaceAbove
  const maxHeight = Math.min(560, Math.max(120, below ? spaceBelow : spaceAbove))
  return below
    ? { left, width, top: rect.bottom + gap, maxHeight }
    : { left, width, bottom: viewport.height - rect.top + gap, maxHeight }
}

function panelStyle(anchor) {
  return {
    position: 'fixed',
    left: `${anchor?.left ?? 12}px`,
    ...(typeof anchor?.top === 'number'
      ? { top: `${anchor.top}px` }
      : { bottom: `${anchor?.bottom ?? 60}px` }),
    width: `${anchor?.width ?? 360}px`,
    maxWidth: 'calc(100vw - 16px)',
    boxSizing: 'border-box',
    maxHeight: `${anchor?.maxHeight ?? 560}px`,
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    padding: '12px',
    overflow: 'hidden',
    color: LABEL,
    background: OVERLAY,
    border: `1px solid ${BORDER}`,
    borderRadius: '12px',
    boxShadow: '0 12px 32px rgba(0,0,0,.18)',
    zIndex: 80,
    fontSize: '12px',
  }
}

// The panel clips to its maxHeight, so the middle section owns the scrollbar.
const bodyStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
  flex: '1 1 auto',
  minHeight: 0,
  overflowY: 'auto',
  overflowX: 'hidden',
  overscrollBehavior: 'contain',
  paddingRight: '2px',
}

const headStyle = { display: 'flex', alignItems: 'flex-start', gap: '8px' }
const titleStyle = { fontSize: '13px', fontWeight: 600 }
const hintStyle = { fontSize: '11px', lineHeight: '1.4', color: MUTED }
const closeStyle = { marginLeft: 'auto', border: 'none', background: 'transparent', color: MUTED, cursor: 'pointer', fontSize: '16px', lineHeight: '1' }
const safeStyle = { flexShrink: 0, fontSize: '11px', lineHeight: '1.45', color: MUTED, padding: '6px 8px', borderRadius: '8px', background: 'var(--dsw-alias-bg-layer-1, rgba(127,127,127,.08))' }
const lockStyle = { flexShrink: 0, padding: '7px 8px', borderRadius: '8px', background: 'color-mix(in srgb, var(--dsw-alias-state-warn-primary, #b45309) 14%, transparent)', color: 'var(--dsw-alias-state-warn-primary, #b45309)', lineHeight: '1.45' }
const levelRowStyle = { flexShrink: 0, display: 'flex', gap: '6px' }

// Three equal cells; the hint for the active cell sits below the group, which
// keeps the skill list in view on short windows.
const radioStyle = { flexShrink: 0, margin: 0, accentColor: BRAND }
const levelLabelStyle = { fontWeight: 500, lineHeight: '1.2', whiteSpace: 'nowrap' }
const levelHintLineStyle = { flexShrink: 0, ...hintStyle }
const editHintStyle = { flexShrink: 0, ...hintStyle }

function levelChoiceStyle(active) {
  return {
    flex: '1 1 0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '7px 4px',
    border: `1px solid ${active ? BRAND : BORDER}`,
    borderRadius: '8px',
    background: active ? `color-mix(in srgb, ${BRAND} 12%, transparent)` : 'transparent',
    cursor: 'pointer',
  }
}

const searchStyle = {
  flexShrink: 0,
  height: '28px',
  padding: '0 8px',
  color: LABEL,
  background: 'var(--dsw-alias-bg-layer-1, transparent)',
  border: `1px solid ${BORDER}`,
  borderRadius: '8px',
  fontSize: '12px',
}

const listStyle = { flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '2px', minHeight: '60px' }

function rowStyle(level) {
  return {
    display: 'grid',
    gridTemplateColumns: '16px 1fr auto',
    alignItems: 'center',
    gap: '6px',
    padding: '3px 4px',
    borderRadius: '6px',
    cursor: level === 'entry' ? 'pointer' : 'default',
    opacity: level === 'entry' ? 1 : 0.7,
  }
}

const nameStyle = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '11px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
const badgeStyle = { fontSize: '10px', padding: '0 4px', borderRadius: '4px', color: BRAND, border: `1px solid color-mix(in srgb, ${BRAND} 45%, transparent)` }
const footStyle = { display: 'flex', alignItems: 'center', gap: '6px', borderTop: `1px solid ${BORDER}`, paddingTop: '8px', flexWrap: 'wrap' }
const errorStyle = { color: 'var(--dsw-alias-state-error-primary, #dc2626)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '220px' }
const retryStyle = { border: 'none', background: 'transparent', color: BRAND, cursor: 'pointer', padding: '0', fontSize: '11px' }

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
        })
      },
    }
  },
})
