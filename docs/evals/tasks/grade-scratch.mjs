// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Grades the from-scratch Quickstart task: an app in `my-board` (or any folder with a package.json)
// must have the pinned versions, register the right nodes, actions and plugins, install, build and
// let a rectangle be drawn in a headless browser (EVAL_SKIP_BROWSER=1 skips that last check).

import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { checkRectangle } from './run-check.mjs'

function findApp(workspace) {
  const preferred = join(workspace, 'my-board')
  if (existsSync(join(preferred, 'package.json'))) return preferred
  for (const entry of readdirSync(workspace)) {
    const dir = join(workspace, entry)
    if (entry !== 'node_modules' && !entry.startsWith('.') && statSync(dir).isDirectory() && existsSync(join(dir, 'package.json'))) return dir
  }
  return existsSync(join(workspace, 'package.json')) ? workspace : undefined
}

function sources(dir) {
  const files = []
  const walk = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.') || entry.name === 'dist') continue
      const path = join(current, entry.name)
      if (entry.isDirectory()) walk(path)
      else if (/\.(tsx?|jsx?)$/.test(entry.name)) files.push(readFileSync(path, 'utf8'))
    }
  }
  walk(dir)
  return files.join('\n')
}

/** Pure checks on package.json and source text; separate from the install so they can be tested. */
export function checkApp(manifest, code) {
  const deps = { ...manifest.dependencies, ...manifest.devDependencies }
  const failures = []
  if (deps.konva !== '10.0.2') failures.push(`konva must be 10.0.2, found ${deps.konva}`)
  if (deps.yjs !== '13.6.27') failures.push(`yjs must be 13.6.27, found ${deps.yjs}`)
  if (!/^\^?~?18\./.test(deps.react ?? '')) failures.push(`react must be 18.x, found ${deps.react}`)
  const weave = Object.entries(deps).filter(([name]) => name.startsWith('@inditextech/weave-'))
  if (new Set(weave.map(([, version]) => version)).size > 1) failures.push('Weave.js packages are on different versions')
  const required = [
    ['WeaveStoreStandalone', 'uses the Standalone store'],
    ['weave-store-standalone/client', 'imports the browser entry of the store'],
    ['renderer', 'passes a renderer'],
    ['WeaveRectangleToolAction', 'registers the rectangle tool'],
    ['WeaveTextToolAction', 'registers the text tool'],
    ['WeaveStageZoomPlugin', 'registers the zoom plugin'],
    ['WeaveStagePanningPlugin', 'registers the panning plugin'],
    ['WeaveNodesSelectionPlugin', 'registers the selection plugin'],
  ]
  for (const [needle, description] of required) if (!code.includes(needle)) failures.push(`does not do this: ${description}`)
  if (code.includes('WeaveTextNode(') && code.includes('WeaveTextV2Node(')) failures.push('registers both text nodes')
  if (/<\s*(React\.)?StrictMode/.test(code)) failures.push('uses React StrictMode')
  return failures
}

function run(command, args, cwd, timeout) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', timeout })
  return { ok: result.status === 0, output: `${result.stdout}${result.stderr}`.trim().slice(-1500) }
}

export async function gradeScratch(workspace) {
  const app = findApp(workspace)
  if (!app) return { pass: false, reason: 'no app with a package.json was created', checks: [] }
  const failures = checkApp(JSON.parse(readFileSync(join(app, 'package.json'), 'utf8')), sources(app))
  if (failures.length) return { pass: false, reason: failures.join('; '), checks: failures }
  const install = run('npm', ['install', '--no-audit', '--no-fund'], app, 300_000)
  if (!install.ok) return { pass: false, reason: 'npm install failed', checks: [], output: install.output }
  const build = run('npm', ['run', 'build'], app, 300_000)
  if (!build.ok) return { pass: false, reason: 'npm run build failed', checks: [], output: build.output }
  if (process.env.EVAL_SKIP_BROWSER === '1') return { pass: true, checks: [] }
  const drawn = await checkRectangle(app)
  if (!drawn.pass) return { pass: false, reason: drawn.reason, checks: [] }
  return { pass: true, checks: [] }
}
