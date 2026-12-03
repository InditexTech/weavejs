// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Runs the golden questions against the agent artifacts of a built docs version.
//
//   node retrieval/check.mjs [--site ../build/site] [--version prerelease] [--floor 0.8] [--out result.json]
//
// Prints hit@1, hit@3 and MRR and lists the questions that missed. Exits non-zero when
// hit@3 is below the floor (retrieval/config.json `hitAt3Floor` unless --floor is given).

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildFromArtifacts, evaluate, loadArtifacts, validateQuestions } from '../lib/retrieval.mjs'

const here = dirname(fileURLToPath(import.meta.url))

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`)
  return index > -1 ? process.argv[index + 1] : fallback
}

const config = JSON.parse(readFileSync(resolve(here, 'config.json'), 'utf8'))
const site = resolve(option('site', resolve(here, '../../build/site')))
const version = option('version', 'prerelease')
const floor = Number(option('floor', config.hitAt3Floor))

const artifacts = loadArtifacts(site, version)
const questions = JSON.parse(readFileSync(resolve(here, 'questions.json'), 'utf8'))
const problems = validateQuestions(questions, new Set(artifacts.manifest.pages.map((page) => page.id)))
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(2)
}

const result = evaluate(questions, buildFromArtifacts(artifacts))
const pct = (value) => `${(value * 100).toFixed(1)}%`
console.log(`Retrieval over ${site}/${version}/_agent (${artifacts.chunks.length} chunks, ${questions.length} questions)`)
console.log(`  hit@1 ${pct(result.hitAt1)}   hit@3 ${pct(result.hitAt3)}   MRR ${result.mrr.toFixed(3)}   floor hit@3 ${pct(floor)}`)
for (const miss of result.misses) console.log(`  MISS ${miss.id}: ${miss.question}\n       got ${miss.top.join(', ') || '(nothing)'}`)

const out = option('out')
if (out) writeFileSync(resolve(out), JSON.stringify({ site, version, floor, ...result }, null, 2) + '\n')

if (result.hitAt3 < floor) {
  console.error(`hit@3 ${pct(result.hitAt3)} is below the floor ${pct(floor)}`)
  process.exit(1)
}
