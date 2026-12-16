/**
 * Pack the package the way its `files` list says, extract the tarball into a
 * temporary directory, and import every runtime entry from the extracted copy.
 *
 * This is deliberately not `npm pack`: the development runtime ships only
 * `node.exe`, and the point here is the file list, not registry metadata.
 *
 *   node scripts/pack-check.mjs
 */

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const manifest = JSON.parse(await fsp.readFile(path.join(root, 'package.json'), 'utf8'))
const temp = await fsp.mkdtemp(path.join(os.tmpdir(), 'skill-picker-pack-'))
const staging = path.join(temp, 'package')
const tarball = path.join(temp, 'package.tgz')
const extracted = path.join(temp, 'extracted')

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function matches(pattern, relative) {
  if (!pattern.includes('*')) return relative === pattern
  const source = pattern.split('*').map(escapeRegExp).join('[^/]*')
  return new RegExp(`^${source}$`).test(relative)
}

function include(relative) {
  if (relative === 'package.json') return true
  return (manifest.files ?? []).some(pattern => matches(pattern, relative))
}

async function walk(directory, prefix = '') {
  const rows = []
  for (const entry of await fsp.readdir(directory, { withFileTypes: true })) {
    const relative = prefix === '' ? entry.name : `${prefix}/${entry.name}`
    if (relative === '.git' || relative === 'node_modules' || relative === 'dist') continue
    if (entry.isDirectory()) rows.push(...await walk(path.join(directory, entry.name), relative))
    else if (entry.isFile()) rows.push(relative)
  }
  return rows
}

/** Create the directory of a file, then a hard copy so the tarball is self-contained. */
async function copy(relative) {
  const destination = path.join(staging, relative)
  await fsp.mkdir(path.dirname(destination), { recursive: true })
  await fsp.copyFile(path.join(root, relative), destination)
}

try {
  const all = await walk(root)
  const selected = all.filter(include).sort()
  for (const relative of selected) await copy(relative)

  // package.json must agree with what the tarball actually carries.
  assert.ok(selected.includes('client.js'), 'files must include client.js')
  assert.ok(selected.includes('index.mjs'), 'files must include index.mjs')
  for (const module of ['src/wrap.mjs', 'src/shape.mjs', 'src/store.mjs', 'src/route.mjs', 'src/cwd.mjs']) {
    assert.ok(selected.includes(module), `files must include ${module}`)
  }
  assert.ok(selected.includes('locale/en.json') && selected.includes('locale/zh.json'), 'files must include both locales')
  assert.ok(selected.includes('icon.svg'), 'files must include the icon')
  assert.ok(selected.includes('cordis.patch.yml'), 'files must include the patch')

  const tar = spawnSync('tar', ['-czf', tarball, '-C', staging, '.'], { stdio: 'inherit' })
  assert.equal(tar.status, 0, 'tar must create the package archive')
  await fsp.mkdir(extracted, { recursive: true })
  const untar = spawnSync('tar', ['-xzf', tarball, '-C', extracted], { stdio: 'inherit' })
  assert.equal(untar.status, 0, 'tar must extract the package archive')

  const packed = (await walk(extracted)).sort()
  assert.deepEqual(packed, selected.sort(), 'the extracted package must carry exactly the declared files')

  assert.equal(manifest.exports['./client'], './client.js')
  assert.equal(manifest.dsh?.client?.platform, 'web')
  assert.deepEqual(manifest.dsh.client.inject, ['@deepseek-ai/dsh-client-ui-conversation'])
  assert.equal(manifest.dsh?.runtime, undefined, 'the host-only runtime tag is not part of the dual-face manifest')

  const patch = await fsp.readFile(path.join(extracted, 'cordis.patch.yml'), 'utf8')
  assert.match(patch, /^\s*- id: dsh-skill-picker$/m)
  assert.match(patch, /^\s*name: dsh-skill-picker$/m)
  for (const locale of ['en.json', 'zh.json']) {
    const value = JSON.parse(await fsp.readFile(path.join(extracted, 'locale', locale), 'utf8'))
    assert.equal(typeof value.meta.title, 'string')
    assert.equal(typeof value.meta.description, 'string')
  }
  const icon = await fsp.readFile(path.join(extracted, 'icon.svg'), 'utf8')
  assert.match(icon, /^<svg\b/)

  // The extracted copy has no node_modules. Borrow the installed peer dependency
  // for this check without writing into the profile.
  const peer = path.resolve(process.env.DSH_PROFILE_DIR ?? root, 'node_modules', '@deepseek-ai', 'schemastery')
  if (fs.existsSync(peer)) {
    const target = path.join(extracted, 'node_modules', '@deepseek-ai', 'schemastery')
    await fsp.mkdir(path.dirname(target), { recursive: true })
    await fsp.symlink(peer, target, 'junction')
  }

  const url = (name) => `${pathToFileURL(path.join(extracted, name)).href}?pack=${Date.now()}`
  const index = await import(url('index.mjs'))
  assert.equal(index.name, 'dsh-skill-picker')
  assert.equal(typeof index.apply, 'function')
  assert.ok(index.Config !== undefined)
  for (const module of ['src/wrap.mjs', 'src/shape.mjs', 'src/store.mjs', 'src/route.mjs', 'src/cwd.mjs']) {
    await import(url(module))
  }
  const shape = await import(url('src/shape.mjs'))
  assert.equal(shape.DEFAULT_DESCRIBED.length, 12)

  // The client bundle registers under the package's module id and exposes a
  // plugin whose apply() registers the chip.
  let registration
  globalThis.window = { __ModuleLoader__: { load(value) { registration = value } } }
  await import(url('client.js'))
  assert.equal(registration.id, manifest.name)
  const plugin = registration.factory((specifier) => {
    if (specifier === 'react') return { createElement: () => ({}) }
    if (specifier === 'react-dom') return { createPortal: (node) => node }
    throw new Error(`unexpected require ${specifier}`)
  })
  let registered
  plugin.apply({
    slots: {
      inject(owner, callback) { callback() },
      register(options, component) { registered = { options, component } },
    },
  })
  assert.equal(registered.options.name, 'conversation.input.left')

  console.log(`packed ${selected.length} files; every runtime entry imported from the extracted archive`)
} finally {
  await fsp.rm(temp, { recursive: true, force: true })
}
