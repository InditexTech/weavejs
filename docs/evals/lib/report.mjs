// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

const mean = (values) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : undefined)
const stddev = (values) => {
  if (values.length < 2) return 0
  const m = mean(values)
  return Math.sqrt(values.reduce((sum, v) => sum + (v - m) ** 2, 0) / (values.length - 1))
}
const totalTokens = (usage) => usage.input + usage.output + usage.reasoning + usage.cacheRead + usage.cacheWrite

/**
 * Pass rate per configuration (and per task), the spread across repeated runs, and mean
 * steps, tokens and cost where the agent reported them. Results of one model only.
 */
export function summarize(results) {
  const configs = [...new Set(results.map((r) => r.config))]
  const taskIds = [...new Set(results.map((r) => r.task))]
  const summary = configs.map((config) => {
    const rows = results.filter((r) => r.config === config)
    const repeats = [...new Set(rows.map((r) => r.run))]
    const perRepeat = repeats.map((run) => mean(rows.filter((r) => r.run === run).map((r) => (r.pass ? 1 : 0))))
    const usages = rows.map((r) => r.usage).filter(Boolean)
    const legacyTokens = rows.map((r) => r.tokens).filter((t) => typeof t === 'number')
    return {
      config,
      runs: rows.length,
      passRate: mean(rows.map((r) => (r.pass ? 1 : 0))),
      stddev: stddev(perRepeat),
      meanSteps: usages.length ? mean(usages.map((u) => u.steps)) : undefined,
      meanTokens: usages.length ? Math.round(mean(usages.map(totalTokens))) : legacyTokens.length ? Math.round(mean(legacyTokens)) : undefined,
      meanCost: usages.length ? mean(usages.map((u) => u.cost)) : undefined,
      totalCost: usages.length ? usages.reduce((sum, u) => sum + u.cost, 0) : undefined,
      perTask: Object.fromEntries(taskIds.map((task) => [task, mean(rows.filter((r) => r.task === task).map((r) => (r.pass ? 1 : 0)))])),
    }
  })
  return { summary, taskIds }
}

const pct = (value) => (value === undefined ? '-' : `${Math.round(value * 100)}%`)
const money = (value) => (value === undefined ? '-' : `$${value.toFixed(3)}`)

/** One section per model: models are never averaged together. */
export function renderReport(runs, results) {
  const models = [...new Set(results.map((r) => r.model))]
  const sections = models.map((model) => {
    const run = runs.find((candidate) => candidate.model === model) || runs[0]
    const { summary, taskIds } = summarize(results.filter((r) => r.model === model))
    return [
      `# Agent task results: ${model || run.agent} (${run.date})`,
      '',
      `Agent: ${run.agent}. Docs version: ${run.version}. Repeats: ${run.repeat}.`,
      '',
      '| Configuration | Runs | Pass rate | Std dev across repeats | Mean steps | Mean tokens | Mean cost | Total cost |',
      '| --- | --- | --- | --- | --- | --- | --- | --- |',
      ...summary.map(
        (row) =>
          `| ${row.config} | ${row.runs} | ${pct(row.passRate)} | ${row.stddev ? pct(row.stddev) : '-'} | ${row.meanSteps === undefined ? '-' : row.meanSteps.toFixed(1)} | ${row.meanTokens ?? '-'} | ${money(row.meanCost)} | ${money(row.totalCost)} |`
      ),
      '',
      `| Task | ${summary.map((row) => row.config).join(' | ')} |`,
      `| --- | ${summary.map(() => '---').join(' | ')} |`,
      ...taskIds.map((task) => `| ${task} | ${summary.map((row) => pct(row.perTask[task])).join(' | ')} |`),
    ].join('\n')
  })
  return sections.join('\n\n') + '\n'
}
