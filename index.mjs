/**
 * dsh-skill-picker: ration the session skill catalog.
 *
 * Wraps `ctx.skills.snapshot` and trims descriptions in the summaries it
 * returns, so the catalog that `dsh-tool-skill` publishes carries every skill
 * name but only the chosen few descriptions. No name is removed: the `skill`
 * tool keeps resolving everything, so a name that another skill references
 * (often unprefixed, e.g. `story-long-write` for `mma-story-long-write`) stays
 * reachable.
 *
 * The picker itself is a browser-facing HTTP route, authenticated through the
 * Host's own `ctx.connection.admit(req)`: the Host enforces browser-cookie
 * authentication plus its Host/Origin trust fence before we read a query or a
 * body, so the route adds no policy of its own and never trusts a header.
 *
 * @module dsh-skill-picker
 */

import path from 'node:path'
import { homedir } from 'node:os'
import z from '@deepseek-ai/schemastery'
import { canonicalCwd } from './src/cwd.mjs'
import { DEFAULT_DESCRIBED } from './src/shape.mjs'
import { createSkillStore } from './src/store.mjs'
import { createStateRoute, MAX_BODY_BYTES } from './src/route.mjs'
import { installSnapshotFilter } from './src/wrap.mjs'

export const name = 'dsh-skill-picker'

/** The registry is required; the browser route is optional (host-only profiles). */
export const inject = ['skills']

export { DEFAULT_DESCRIBED }

export const Config = z.object({
  /** `full` = stock behavior, `entry` = descriptions for `described` only, `names` = names only. */
  level: z.string().default('entry').volatile(),
  /** Skill names that keep their description while `level` is `entry`. */
  described: z.array(z.string()).default(DEFAULT_DESCRIBED).volatile(),
  /** Give a subagent session no catalog at all; it can still load skills by name. */
  skipSubagents: z.boolean().default(true).volatile(),
})

/** Read a possibly-volatile config reference. */
function value(ref, fallback) {
  if (ref === undefined || ref === null) return fallback
  if (typeof ref.get === 'function') return ref.get()
  return ref
}

/** Resolve the durable state file next to the Host's home, not inside the package. */
function defaultStateFile() {
  const home = typeof process.env.DSH_HOME === 'string' && process.env.DSH_HOME.length > 0
    ? process.env.DSH_HOME
    : path.join(homedir(), '.dsh')
  return path.join(home, 'skill-picker', 'state.json')
}

/**
 * Read a PUT body with a hard cap.
 * @param request - incoming HTTP request.
 * @param limit - maximum accepted bytes.
 * @returns the request text.
 */
async function readBody(request, limit) {
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > limit) {
      const error = new Error('body too large')
      error.tooLarge = true
      throw error
    }
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

/** Write one JSON response and finish it. */
function sendJson(response, status, body, headers = {}) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...headers,
  })
  response.end(JSON.stringify(body))
}

/**
 * Create the plugin, optionally overriding where durable state lives.
 * @param options - `stateFile` (absolute path) and `now` (clock) overrides for tests.
 * @returns the `apply` function DSH mounts.
 */
export function createPlugin(options = {}) {
  return function apply(ctx, config = {}) {
    const registry = ctx.skills
    if (registry === undefined || typeof registry.snapshot !== 'function') {
      ctx.logger?.warn?.('skill-picker: ctx.skills.snapshot is unavailable, catalog left untouched')
      return
    }

    const stateFile = options.stateFile ?? defaultStateFile()
    const store = createSkillStore({
      file: stateFile,
      ...(options.now === undefined ? {} : { now: options.now }),
      onWarn: (message) => ctx.logger?.warn?.(message),
    })
    const ready = store.load()

    /** The selection a directory with no stored preference starts from. */
    const defaults = () => {
      const described = value(config.described, DEFAULT_DESCRIBED)
      return {
        level: value(config.level, 'entry'),
        described: Array.isArray(described) ? [...described] : [...DEFAULT_DESCRIBED],
      }
    }

    /**
     * Resolve one Session's selection, freezing it on the first catalog build.
     * This is the ONLY place a Session is frozen: the picker's GET must never
     * create one, or opening the popover would rewrite a live conversation.
     */
    const resolve = async ({ sessionId, cwd }) => {
      await ready
      const existing = store.frozen(sessionId)
      if (existing !== undefined) return existing
      const key = canonicalCwd(cwd)
      const selection = store.preference(key, defaults())
      const frozen = store.freeze(sessionId, selection, key)
      // freeze() already scheduled the write; wait for that write instead of
      // scheduling a second one of the same state.
      await store.whenSettled()
      return frozen
    }

    let restore
    try {
      restore = installSnapshotFilter(registry, {
        resolve,
        get skipSubagents() {
          return value(config.skipSubagents, true) === true
        },
        onWarn: (message) => ctx.logger?.warn?.(message),
      })
    } catch (error) {
      ctx.logger?.warn?.(`skill-picker: could not wrap ctx.skills.snapshot: ${String(error)}`)
      return
    }

    /**
     * Installed skills for the picker; scoped to the Session's agent preset when
     * it is live. `list` is not the wrapped `snapshot`, so descriptions here are
     * always the raw originals the panel previews and searches.
     */
    const listSkills = async (cwd, sessionId) => {
      const agents = typeof ctx.get === 'function' ? ctx.get('agents') : undefined
      const agent = typeof sessionId === 'string' && typeof agents?.get === 'function'
        ? agents.get(sessionId)
        : undefined
      const listed = await registry.list(agent === undefined ? { cwd } : { cwd, scope: agent })
      return (Array.isArray(listed) ? listed : [])
        .filter(skill => skill !== null && typeof skill === 'object' && skill.invocation?.modelInvocable === true)
        .map(skill => ({
          name: skill.name,
          description: typeof skill.description === 'string' ? skill.description : '',
        }))
    }

    // `defaultSelection` is a function, not a snapshot: a user who edits Config
    // between two panel reads must see the same fallback the next freeze uses.
    const route = createStateRoute({ store, listSkills, defaultSelection: defaults, ready })

    // The browser half is optional: a composition without a web server keeps the
    // catalog shaping and simply has no picker surface.
    if (typeof ctx.inject === 'function') {
      ctx.inject(['webServer', 'connection'], (browser) => {
        const handler = async (request, response) => {
          // Admission first: the Host checks its Host/Origin trust fence and the
          // signed browser cookie, and answers 401/403 for us.
          const admission = browser.connection.admit(request)
          if (admission !== undefined && 'rejection' in admission) {
            response.writeHead(admission.rejection, {
              'content-type': 'text/plain; charset=utf-8',
              'cache-control': 'no-store',
            })
            response.end(admission.rejection === 401 ? 'unauthorized' : 'forbidden')
            return
          }
          let body
          if ((request.method ?? '').toUpperCase() === 'PUT') {
            try {
              body = await readBody(request, MAX_BODY_BYTES)
            } catch (error) {
              if (error?.tooLarge === true) {
                sendJson(response, 413, { error: 'selection body too large' })
              } else {
                sendJson(response, 400, { error: 'could not read selection body' })
              }
              return
            }
          }
          try {
            const result = await route.handle({
              method: request.method,
              url: request.url,
              headers: request.headers ?? {},
              body,
            })
            sendJson(response, result.status, result.body, result.headers)
          } catch (error) {
            ctx.logger?.warn?.(`skill-picker: state route failed: ${String(error)}`)
            if (!response.headersSent) sendJson(response, 500, { error: 'internal error' })
            else response.end()
          }
        }

        browser.effect(() => browser.webServer.register({
          kind: 'exact',
          path: route.path,
          handler,
        }))
      })
    }

    ctx.effect?.(() => {
      return () => {
        restore()
        void store.flush()
      }
    })
  }
}

export const apply = createPlugin()
