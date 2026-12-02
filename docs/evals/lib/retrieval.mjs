// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildIndex, searchPages } from './search.mjs'

export function loadArtifacts(siteDir, version) {
  const dir = join(siteDir, version, '_agent')
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'))
  const chunks = readFileSync(join(dir, 'chunks.jsonl'), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))
  return { manifest, chunks, dir }
}

/**
 * Runs every question against the index. A question is a hit at k when one of its
 * answer pages is among the first k ranked pages.
 */
export function evaluate(questions, index, { k = [1, 3] } = {}) {
  const misses = []
  const hits = Object.fromEntries(k.map((value) => [value, 0]))
  let reciprocalRank = 0
  for (const question of questions) {
    const ranked = searchPages(index, question.question, Math.max(...k, 10)).map((entry) => entry.page)
    const position = ranked.findIndex((page) => question.answers.includes(page))
    if (position >= 0) reciprocalRank += 1 / (position + 1)
    for (const value of k) if (position >= 0 && position < value) hits[value] += 1
    if (position < 0 || position >= Math.max(...k)) misses.push({ id: question.id, question: question.question, top: ranked.slice(0, 3) })
  }
  const total = questions.length
  return {
    questions: total,
    hitAt1: hits[1] / total,
    hitAt3: hits[3] / total,
    mrr: reciprocalRank / total,
    misses,
  }
}

export function validateQuestions(questions, pageIds) {
  const problems = []
  const ids = new Set()
  for (const question of questions) {
    if (ids.has(question.id)) problems.push(`duplicate question id ${question.id}`)
    ids.add(question.id)
    if (!question.question || !Array.isArray(question.answers) || question.answers.length === 0) problems.push(`${question.id}: needs a question and at least one answer page`)
    for (const answer of question.answers || []) if (!pageIds.has(answer)) problems.push(`${question.id}: answer page ${answer} does not exist`)
  }
  return problems
}

export function buildFromArtifacts(artifacts) {
  return buildIndex(artifacts.chunks, artifacts.manifest.pages)
}
