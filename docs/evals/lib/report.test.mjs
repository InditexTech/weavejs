// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { renderReport, summarize } from './report.mjs'

const usage = (steps, cost) => ({ input: 10, output: 20, reasoning: 0, cacheRead: 100, cacheWrite: 10, cost, steps })
const results = [
  { config: 'baseline', task: 'a', run: 1, pass: true, usage: usage(10, 0.1) },
  { config: 'baseline', task: 'b', run: 1, pass: false, usage: usage(20, 0.3) },
  { config: 'baseline', task: 'a', run: 2, pass: false },
  { config: 'baseline', task: 'b', run: 2, pass: false },
  { config: 'docs-on-disk', task: 'a', run: 1, pass: true },
  { config: 'docs-on-disk', task: 'b', run: 1, pass: true },
]

describe('summarize', () => {
  const { summary } = summarize(results)
  const baseline = summary.find((row) => row.config === 'baseline')

  it('computes the pass rate per configuration and per task', () => {
    assert.equal(baseline.passRate, 0.25)
    assert.equal(baseline.perTask.a, 0.5)
    assert.equal(summary.find((row) => row.config === 'docs-on-disk').passRate, 1)
  })
  it('reports the spread across repeated runs', () => {
    assert.ok(Math.abs(baseline.stddev - Math.sqrt(0.125)) < 1e-9)
  })
  it('averages steps, tokens and cost where reported', () => {
    assert.equal(baseline.meanSteps, 15)
    assert.equal(baseline.meanTokens, 140)
    assert.ok(Math.abs(baseline.meanCost - 0.2) < 1e-9)
    assert.ok(Math.abs(baseline.totalCost - 0.4) < 1e-9)
  })
})

describe('renderReport', () => {
  const run = { date: '2026-12-01', agent: 'opencode', repeat: 2, version: 'prerelease' }

  it('puts every configuration side by side for every task', () => {
    const text = renderReport([{ ...run, model: 'm1' }], results.map((r) => ({ ...r, model: 'm1' })))
    assert.match(text, /\| baseline \| 4 \| 25% \|/)
    assert.match(text, /\| Task \| baseline \| docs-on-disk \|/)
    assert.match(text, /\| a \| 50% \| 100% \|/)
  })

  it('keeps each model in its own section and never averages them', () => {
    const text = renderReport(
      [{ ...run, model: 'haiku' }, { ...run, model: 'sonnet' }],
      [
        { config: 'baseline', task: 'a', run: 1, pass: true, model: 'haiku' },
        { config: 'baseline', task: 'a', run: 1, pass: false, model: 'sonnet' },
      ]
    )
    assert.match(text, /# Agent task results: haiku[\s\S]*\| baseline \| 1 \| 100% \|/)
    assert.match(text, /# Agent task results: sonnet[\s\S]*\| baseline \| 1 \| 0% \|/)
  })
})
