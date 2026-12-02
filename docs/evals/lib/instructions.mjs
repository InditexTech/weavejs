// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Instruction block the docs-on-disk and search configurations give the agent. It stands in
// for the block the quickstart skill writes, so the evals measure the same guidance.

export const BEGIN = '<!-- BEGIN:weave-agent-rules -->'
export const END = '<!-- END:weave-agent-rules -->'

/** `|<dir>:{a.md,b.md}` lines, one per directory, like the compact docs indexes agents read well. */
export function compactIndex(pages, { exclude = ['release-notes'] } = {}) {
  const byDirectory = new Map()
  for (const page of pages) {
    if (exclude.some((section) => page.id.includes(`:${section}/`))) continue
    const path = page.markdown.split('/_agent/pages/')[1]
    const slash = path.lastIndexOf('/')
    const directory = path.slice(0, slash)
    const file = path.slice(slash + 1)
    if (!byDirectory.has(directory)) byDirectory.set(directory, [])
    byDirectory.get(directory).push(file)
  }
  return [...byDirectory.keys()]
    .sort()
    .map((directory) => `|${directory}:{${byDirectory.get(directory).sort().join(',')}}`)
    .join('\n')
}

export function renderBlock({ version, root, index, deprecated = [], skills = [], searchCommand }) {
  const lines = [
    BEGIN,
    '## Weave.js: your training data is out of date for this version',
    '',
    `This project uses @inditextech/weave-sdk ${version}. Before writing Weave.js code, read the matching documentation in \`${root}\` instead of relying on memory. Prefer retrieval over what you remember.`,
  ]
  if (searchCommand) lines.push('', `To search the documentation run: \`${searchCommand} "<query>"\`.`)
  if (deprecated.length) lines.push('', `Deprecated: ${deprecated.join(', ')}.`)
  if (skills.length) {
    lines.push('', 'Skills (explore the project first, then load the one that fits the task):')
    for (const skill of skills) lines.push(`- ${skill.task}: \`${skill.path}\``)
  }
  lines.push('', `[Weave.js Docs Index]|root: ${root}/pages`, index, END)
  return lines.join('\n') + '\n'
}
