/**
 * GENERATED FILE — do not edit.
 *
 * Source: client-entry.mjs (the canonical implementation).
 * Regenerate with scripts/build-client.mjs from the plugin directory; the only
 * transformation is stripping the top-level `export ` keywords and wrapping the
 * body in the browser module system s lazy factory, because a plugin outside the
 * DSH build cannot emit chunked browser modules.
 */
window.__ModuleLoader__.load({
  id: 'dsh-skill-picker',
  factory(require) {
    const React = require('react')
    let ReactDOM
    try { ReactDOM = require('react-dom') } catch (error) { ReactDOM = undefined }

/**
 * Skill-picker chip — the browser half of `dsh-skill-picker`.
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
 * changes, so a change made after that point only pays for the current Session
 * and cannot reclaim it. The chip keeps working in that state — it edits what
 * the *next* Session will use — and says so.
 *
 * This file is the canonical source. `client.js` is generated from it by the
 * build command recorded at the top of that file: the browser module system
 * only loads `window.__ModuleLoader__.load({ id, factory })` scripts, so a
 * hand-written plugin inlines this body instead of importing it.
 *
 * @module client-entry
 */

/** Client packages this half waits for; the Slot is declared by the first. */
const CLIENT_INJECT = ['@deepseek-ai/dsh-client-ui-conversation']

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
  subtitle: '只改描述，名字一条不删；未描述的按名仍可加载',
  levels: {
    full: { label: '全量', hint: '每条都带描述，等同原生行为' },
    entry: { label: '仅入口', hint: '只有勾选的技能带描述' },
    names: { label: '仅名字', hint: '全部只留名字，最省' },
  },
  described: '带描述',
  search: '筛选技能',
  locked: '本会话已开始，改动只影响新会话',
  empty: '没有匹配的技能',
  saving: '保存中…',
  retry: '重试',
  close: '关闭',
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
    const cwd = typeof props?.useSessions === 'function' && sessionId !== undefined
      ? props.useSessions(state => state?.byId?.[sessionId]?.cwd)
      : undefined

    const [open, setOpen] = React.useState(false)
    const [state, setState] = React.useState(null)
    const [error, setError] = React.useState(null)
    const [busy, setBusy] = React.useState(false)
    const [query, setQuery] = React.useState('')
    const [anchor, setAnchor] = React.useState(null)
    const buttonRef = React.useRef(null)
    const panelRef = React.useRef(null)

    const url = stateUrl(getDocument()?.baseURI, cwd, sessionId)

    const load = React.useCallback(async () => {
      if (typeof sessionId !== 'string') return
      setError(null)
      try {
        const response = await fetchImpl(url, { headers: { accept: 'application/json' } })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        setState(normalizeState(await response.json()))
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : String(failure))
      }
    }, [url, sessionId, fetchImpl])

    React.useEffect(() => { void load() }, [load])

    const save = React.useCallback(async (next) => {
      setBusy(true)
      setError(null)
      setState(previous => (previous === null ? previous : { ...previous, preference: next }))
      try {
        const response = await fetchImpl(url, {
          method: 'PUT',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(next),
        })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        setState(normalizeState(await response.json()))
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : String(failure))
        void load()
      } finally {
        setBusy(false)
      }
    }, [url, fetchImpl, load])

    const openPopover = React.useCallback(() => {
      const element = buttonRef.current
      const win = getWindow()
      if (element === null || element === undefined || win === undefined) {
        setOpen(true)
        return
      }
      const rect = element.getBoundingClientRect()
      setAnchor({ left: Math.max(8, Math.min(rect.left, win.innerWidth - 372)), bottom: win.innerHeight - rect.top + 8 })
      setOpen(true)
    }, [getWindow])

    React.useEffect(() => {
      if (!open) return undefined
      const document0 = getDocument()
      if (document0 === undefined) return undefined
      const onPointerDown = (event) => {
        const target = event.target
        if (panelRef.current?.contains(target) === true || buttonRef.current?.contains(target) === true) return
        setOpen(false)
      }
      const onKeyDown = (event) => { if (event.key === 'Escape') setOpen(false) }
      document0.addEventListener('pointerdown', onPointerDown, true)
      document0.addEventListener('keydown', onKeyDown)
      return () => {
        document0.removeEventListener('pointerdown', onPointerDown, true)
        document0.removeEventListener('keydown', onKeyDown)
      }
    }, [open, getDocument])

    const preference = state?.preference ?? { level: 'entry', described: [] }
    const locked = state?.locked ?? null
    const skills = state?.skills ?? []
    const describedCount = preference.described.length
    const chipLabel = state === null
      ? TEXT.chip
      : `${TEXT.chip} ${describedCount}/${skills.length}`

    const button = h('button', {
      type: 'button',
      ref: buttonRef,
      'aria-haspopup': 'dialog',
      'aria-expanded': open,
      'aria-label': `${TEXT.chip}：${TEXT.levels[preference.level]?.label ?? preference.level}`,
      title: `${TEXT.levels[preference.level]?.label ?? preference.level} · ${TEXT.levels[preference.level]?.hint ?? ''}`,
      onClick: () => (open ? setOpen(false) : openPopover()),
      style: chipStyle(open),
    }, chipLabel, locked === null ? null : ' 🔒')

    if (!open || typeof sessionId !== 'string') return button

    const filter = query.trim().toLowerCase()
    const visible = filter === ''
      ? skills
      : skills.filter(skill => skill.name.toLowerCase().includes(filter) || skill.description.toLowerCase().includes(filter))

    const panel = h('div', {
      ref: panelRef,
      role: 'dialog',
      'aria-label': TEXT.title,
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
      locked === null ? null : h('div', { key: 'lock', style: lockStyle }, `${TEXT.locked}（${TEXT.levels[locked.level]?.label ?? locked.level}）`),
      h('div', { key: 'levels', style: levelRowStyle }, LEVELS.map(level => h('label', {
        key: level,
        style: levelChoiceStyle(preference.level === level),
        title: TEXT.levels[level].hint,
      }, [
        h('input', {
          key: 'r',
          type: 'radio',
          name: 'skill-picker-level',
          checked: preference.level === level,
          onChange: () => { void save({ level, described: preference.described }) },
          style: { accentColor: 'var(--dsw-alias-brand-primary, currentColor)' },
        }),
        h('span', { key: 'l', style: { fontWeight: 500 } }, TEXT.levels[level].label),
        h('span', { key: 'h', style: hintStyle }, TEXT.levels[level].hint),
      ]))),
      h('input', {
        key: 'q',
        type: 'search',
        value: query,
        placeholder: TEXT.search,
        onChange: event => setQuery(event.target.value),
        style: searchStyle,
      }),
      h('div', { key: 'list', style: listStyle }, visible.length === 0
        ? h('div', { key: 'none', style: hintStyle }, TEXT.empty)
        : visible.map(skill => h('label', {
          key: skill.name,
          style: rowStyle(preference.level),
          title: skill.description === '' ? skill.name : skill.description,
        }, [
          h('input', {
            key: 'c',
            type: 'checkbox',
            disabled: preference.level !== 'entry',
            checked: preference.described.includes(skill.name),
            onChange: event => {
              void save({
                level: preference.level,
                described: setDescribed(preference.described, skill.name, event.target.checked),
              })
            },
          }),
          h('span', { key: 'n', style: nameStyle }, skill.name),
          preference.described.includes(skill.name)
            ? h('span', { key: 'd', style: badgeStyle }, TEXT.described)
            : null,
        ]))),
      h('div', { key: 'foot', style: footStyle }, [
        error === null ? null : h('span', { key: 'e', style: errorStyle }, error),
        busy ? h('span', { key: 'b', style: hintStyle }, TEXT.saving) : null,
        h('span', { key: 's', style: { marginLeft: 'auto', ...hintStyle } },
          `${estimateChars(skills, preference.level, preference.described)} 字符 · ≈${estimateTokens(estimateChars(skills, preference.level, preference.described))} tok`),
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

function panelStyle(anchor) {
  return {
    position: 'fixed',
    left: `${anchor?.left ?? 12}px`,
    bottom: `${anchor?.bottom ?? 60}px`,
    width: '360px',
    maxHeight: 'min(520px, 70vh)',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    padding: '12px',
    color: LABEL,
    background: OVERLAY,
    border: `1px solid ${BORDER}`,
    borderRadius: '12px',
    boxShadow: '0 12px 32px rgba(0,0,0,.18)',
    zIndex: 80,
    fontSize: '12px',
  }
}

const headStyle = { display: 'flex', alignItems: 'flex-start', gap: '8px' }
const titleStyle = { fontSize: '13px', fontWeight: 600 }
const hintStyle = { fontSize: '11px', lineHeight: '1.4', color: MUTED }
const closeStyle = { marginLeft: 'auto', border: 'none', background: 'transparent', color: MUTED, cursor: 'pointer', fontSize: '16px', lineHeight: '1' }
const lockStyle = { padding: '6px 8px', borderRadius: '8px', background: 'color-mix(in srgb, #f59e0b 14%, transparent)', color: 'var(--dsw-alias-state-warn-primary, #b45309)' }
const levelRowStyle = { display: 'flex', flexDirection: 'column', gap: '6px' }

function levelChoiceStyle(active) {
  return {
    display: 'grid',
    gridTemplateColumns: '16px auto',
    gridTemplateRows: 'auto auto',
    columnGap: '6px',
    alignItems: 'center',
    padding: '6px 8px',
    border: `1px solid ${active ? BRAND : BORDER}`,
    borderRadius: '8px',
    cursor: 'pointer',
  }
}

const searchStyle = {
  height: '28px',
  padding: '0 8px',
  color: LABEL,
  background: 'var(--dsw-alias-bg-layer-1, transparent)',
  border: `1px solid ${BORDER}`,
  borderRadius: '8px',
  fontSize: '12px',
}

const listStyle = { display: 'flex', flexDirection: 'column', gap: '2px', overflowY: 'auto', minHeight: '80px', maxHeight: '260px' }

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
const footStyle = { display: 'flex', alignItems: 'center', gap: '6px', borderTop: `1px solid ${BORDER}`, paddingTop: '8px' }
const errorStyle = { color: 'var(--dsw-alias-state-error-primary, #dc2626)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }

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
