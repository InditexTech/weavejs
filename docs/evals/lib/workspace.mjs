// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { cpSync, existsSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const EVALS_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const NODE_MODULES = join(EVALS_ROOT, 'node_modules')

/**
 * Creates a throwaway project from the fixture skeleton. Dependencies come from this
 * package's own `node_modules` (symlinked), so no run installs anything.
 */
export function createWorkspace(label = 'task') {
  const dir = mkdtempSync(join(tmpdir(), `weave-eval-${label}-`))
  cpSync(join(EVALS_ROOT, 'fixture', 'skeleton'), dir, { recursive: true })
  symlinkSync(NODE_MODULES, join(dir, 'node_modules'), 'dir')
  return dir
}

export function writeWorkspaceFile(workspace, relativePath, contents) {
  const target = join(workspace, relativePath)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, contents)
}

export function workspaceReady() {
  return existsSync(join(NODE_MODULES, 'typescript', 'bin', 'tsc'))
}
