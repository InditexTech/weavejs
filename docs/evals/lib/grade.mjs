// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runChecks } from './checks.mjs'
import { NODE_MODULES, restoreNodeModules } from './workspace.mjs'

export function typecheck(workspace) {
  const tsc = join(NODE_MODULES, 'typescript', 'bin', 'tsc')
  const result = spawnSync(process.execPath, [tsc, '--noEmit', '-p', join(workspace, 'tsconfig.json')], { encoding: 'utf8', cwd: workspace })
  return { ok: result.status === 0, output: `${result.stdout}${result.stderr}`.trim().slice(0, 4000) }
}

/**
 * Grades a workspace without a human: the solution file must exist, type-check against the
 * installed SDK and pass the task's structural checks.
 */
export async function gradeWorkspace(workspace, task) {
  if (task.grade) return await task.grade(workspace)
  const solution = join(workspace, task.file)
  if (!existsSync(solution)) {
    return { pass: false, reason: `${task.file} was not written`, typecheck: { ok: false, output: '' }, checks: [] }
  }
  restoreNodeModules(workspace)
  const compiled = typecheck(workspace)
  const checks = runChecks(readFileSync(solution, 'utf8'), task.checks)
  const failedChecks = checks.filter((check) => !check.ok)
  const pass = compiled.ok && failedChecks.length === 0
  const reason = pass ? undefined : !compiled.ok ? 'does not type-check' : `failed: ${failedChecks.map((check) => check.description).join('; ')}`
  return { pass, reason, typecheck: compiled, checks }
}
