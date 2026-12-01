// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Prints the side-by-side report of one or more result files.
//   node runner/report.mjs results/2026-12-01-baseline.json [more.json]  [--write]

import { readFileSync, writeFileSync } from 'node:fs'
import { renderReport } from '../lib/report.mjs'

const files = process.argv.slice(2).filter((arg) => !arg.startsWith('--'))
if (!files.length) {
  console.error('usage: node runner/report.mjs <results.json>... [--write]')
  process.exit(2)
}
const loaded = files.map((file) => ({ file, ...JSON.parse(readFileSync(file, 'utf8')) }))
const report = renderReport(
  loaded.map((entry) => entry.run),
  loaded.flatMap((entry) => entry.results.map((result) => ({ ...result, model: entry.run.model })))
)
console.log(report)
if (process.argv.includes('--write')) for (const { file } of loaded) writeFileSync(file.replace(/\.json$/, '.md'), report)
