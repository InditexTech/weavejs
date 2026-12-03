// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Grades the kept workspaces of a results file again, without running any agent. Use it after a
// grading fix: the agents' work is the same, only the verdict changes. The file is rewritten
// with `regraded` set on every run whose verdict changed.
//
//   node runner/regrade.mjs results/<file>.json

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { gradeWorkspace } from '../lib/grade.mjs'
import { tasks } from '../tasks/tasks.mjs'

const file = process.argv[2]
if (!file) {
  console.error('usage: node runner/regrade.mjs <results.json>')
  process.exit(2)
}
const data = JSON.parse(readFileSync(file, 'utf8'))
let changed = 0
for (const result of data.results) {
  const task = tasks.find((candidate) => candidate.id === result.task)
  if (!task || !existsSync(result.workspace)) {
    console.log(`skip ${result.config} ${result.task} #${result.run}: workspace is gone`)
    continue
  }
  const grade = await gradeWorkspace(result.workspace, task)
  if (grade.pass !== result.pass || grade.reason !== result.reason) {
    changed += 1
    console.log(`${result.pass ? 'pass' : 'FAIL'} -> ${grade.pass ? 'pass' : 'FAIL'} ${result.config} ${result.task} #${result.run}${grade.reason ? ` - ${grade.reason}` : ''}`)
    result.regraded = { was: { pass: result.pass, reason: result.reason } }
    result.pass = grade.pass
    result.reason = grade.reason
  }
}
writeFileSync(file, JSON.stringify(data, null, 2) + '\n')
console.log(`${changed} verdicts changed in ${file}`)
