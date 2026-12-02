// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Proves the graders: every task's known-good solution must pass, and an empty solution
// must fail.
//
//   node tasks/grade-known-good.mjs

import { cpSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gradeWorkspace } from '../lib/grade.mjs'
import { createWorkspace, workspaceReady, writeWorkspaceFile } from '../lib/workspace.mjs'
import { tasks } from './tasks.mjs'

const here = dirname(fileURLToPath(import.meta.url))
if (!workspaceReady()) {
  console.error('Run `npm install` in docs/evals first.')
  process.exit(2)
}

let failed = 0
for (const task of tasks) {
  const good = createWorkspace(task.id, task)
  if (task.workspace === 'empty') {
    // The Quickstart example, with its version placeholder set to a published release.
    const example = resolve(here, '../../src/modules/main/examples/quickstart')
    cpSync(example, resolve(good, 'my-board'), { recursive: true })
    const manifest = resolve(good, 'my-board/package.json')
    writeFileSync(manifest, readFileSync(manifest, 'utf8').replaceAll('{weave-version}', '5.12.0'))
  } else {
    writeWorkspaceFile(good, task.file, readFileSync(resolve(here, 'known-good', `${task.id}.ts`), 'utf8'))
  }
  const passing = await gradeWorkspace(good, task)

  const empty = createWorkspace(`${task.id}-empty`, task)
  if (task.workspace !== 'empty') writeWorkspaceFile(empty, task.file, 'export {};\n')
  const failing = await gradeWorkspace(empty, task)

  const ok = passing.pass && !failing.pass
  if (!ok) failed += 1
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${task.id}${passing.pass ? '' : ` (known-good: ${passing.reason})`}${failing.pass ? ' (empty solution passed)' : ''}`)
  if (!passing.pass && passing.typecheck?.output) console.log(passing.typecheck?.output.split('\n').map((line) => `       ${line}`).join('\n'))
}
console.log(`${tasks.length - failed}/${tasks.length} tasks verified`)
process.exit(failed ? 1 : 0)
