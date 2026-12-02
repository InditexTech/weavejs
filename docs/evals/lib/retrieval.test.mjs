// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildIndex, searchPages, tokenize } from './search.mjs'
import { evaluate, validateQuestions } from './retrieval.mjs'

const chunks = [
  { id: 'a#x', page: 'a', title: 'WeaveStickyNoteNode', section: 'Overview', content: 'A sticky note node for brainstorming.' },
  { id: 'b#x', page: 'b', title: 'WeaveRectangleNode', section: 'Overview', content: 'A rectangle node.' },
  { id: 'c#x', page: 'c', title: 'Release 5.9.0', section: 'Added', content: 'Adds the sticky note canvas primitive.' },
]
const index = buildIndex(chunks, [{ id: 'a', symbols: ['WeaveStickyNoteNode'] }])

describe('tokenize', () => {
  it('splits camelCase while keeping the whole identifier, and drops stopwords', () => {
    assert.deepEqual(tokenize('How do I use WeaveStickyNoteNode?'), ['weavestickynotenode', 'weave', 'sticky', 'note', 'node'])
  })
  it('folds simple plurals', () => {
    assert.deepEqual(tokenize('notes'), ['note'])
  })
})

describe('searchPages', () => {
  it('ranks the page that is about the query first', () => {
    assert.equal(searchPages(index, 'sticky note')[0].page, 'a')
    assert.equal(searchPages(index, 'rectangle')[0].page, 'b')
  })
  it('returns nothing for a query with no known term', () => {
    assert.deepEqual(searchPages(index, 'kubernetes'), [])
  })
})

describe('evaluate', () => {
  it('computes hit@1, hit@3 and MRR and lists misses', () => {
    const questions = [
      { id: 'q1', question: 'sticky note', answers: ['a'] },
      { id: 'q2', question: 'sticky note', answers: ['c'] },
      { id: 'q3', question: 'kubernetes', answers: ['b'] },
    ]
    const result = evaluate(questions, index)
    assert.equal(result.questions, 3)
    assert.equal(result.hitAt1, 1 / 3)
    assert.equal(result.hitAt3, 2 / 3)
    assert.ok(Math.abs(result.mrr - (1 + 1 / 2) / 3) < 1e-9)
    assert.deepEqual(result.misses.map((m) => m.id), ['q3'])
  })
})

describe('validateQuestions', () => {
  it('reports duplicate ids, empty answers and unknown pages', () => {
    const problems = validateQuestions(
      [
        { id: 'q', question: 'x', answers: ['a'] },
        { id: 'q', question: 'y', answers: [] },
        { id: 'z', question: 'w', answers: ['nope'] },
      ],
      new Set(['a'])
    )
    assert.equal(problems.length, 3)
  })
})
