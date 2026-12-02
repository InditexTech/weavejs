// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const EVALS_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const NODE_MODULES = join(EVALS_ROOT, 'node_modules')

/**
 * Creates a throwaway project from the fixture skeleton. Dependencies come from this
 * package's own `node_modules` (symlinked), so no run installs anything.
 */
export function createWorkspace(label = 'task', task = {}) {
  const dir = mkdtempSync(join(tmpdir(), `weave-eval-${label}-`))
  if (task.workspace === 'empty') {
    // A clean repository, as a user starts the Quickstart. The agent installs what it needs.
    spawnSync('git', ['init', '-q'], { cwd: dir })
    return dir
  }
  cpSync(join(EVALS_ROOT, 'fixture', 'skeleton'), dir, { recursive: true })
  symlinkSync(NODE_MODULES, join(dir, 'node_modules'), 'dir')
  for (const [path, contents] of Object.entries(task.files ?? {})) writeWorkspaceFile(dir, path, contents)
  return dir
}

/**
 * An agent that runs `npm install` replaces the symlinked `node_modules` with its own, which has no
 * `@types/node` and would fail every type-check for a reason that has nothing to do with the solution.
 * Grading puts the shared one back and keeps the agent's as `node_modules.agent`.
 */
export function restoreNodeModules(workspace) {
  const target = join(workspace, 'node_modules')
  if (!existsSync(target) && !isLink(target)) return false
  if (isLink(target)) return false
  renameSync(target, join(workspace, 'node_modules.agent'))
  symlinkSync(NODE_MODULES, target, 'dir')
  return true
}

function isLink(path) {
  try {
    return lstatSync(path).isSymbolicLink()
  } catch {
    return false
  }
}

export function writeWorkspaceFile(workspace, relativePath, contents) {
  const target = join(workspace, relativePath)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, contents)
}

export function workspaceReady() {
  return existsSync(join(NODE_MODULES, 'typescript', 'bin', 'tsc'))
}
