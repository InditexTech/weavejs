// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { cpSync, existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { compactIndex, renderBlock } from './instructions.mjs'
import { EVALS_ROOT, writeWorkspaceFile } from './workspace.mjs'

const SKILLS_DIR = resolve(EVALS_ROOT, '../../skills')

function loadArtifacts(site, version) {
  const dir = join(site, version, '_agent')
  return { dir, manifest: JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) }
}

function putDocsOnDisk(workspace, { site, version }, searchable) {
  const { dir, manifest } = loadArtifacts(site, version)
  cpSync(join(dir, 'pages'), join(workspace, '.weave-docs', 'pages'), { recursive: true })
  if (searchable) {
    for (const file of ['chunks.jsonl', 'manifest.json']) cpSync(join(dir, file), join(workspace, '.weave-docs', file))
    cpSync(join(EVALS_ROOT, 'lib', 'search.mjs'), join(workspace, '.weave-docs', 'search-lib.mjs'))
    cpSync(join(EVALS_ROOT, 'lib', 'search-cli.mjs'), join(workspace, '.weave-docs', 'search.mjs'))
  }
  return manifest
}

function agentsMd({ manifest, version, searchable, skills }) {
  const deprecated = manifest.pages.filter((page) => page.deprecated).map((page) => page.title.replace(/ \(deprecated\)$/, ''))
  return renderBlock({
    version,
    root: '.weave-docs',
    index: compactIndex(manifest.pages),
    deprecated,
    skills,
    searchCommand: searchable ? 'node .weave-docs/search.mjs' : undefined,
  })
}

const MCP_CLI = resolve(EVALS_ROOT, '../../code/packages/weave-mcp/dist/cli.js')

function putSkills(workspace) {
  for (const entry of readdirSync(SKILLS_DIR, { withFileTypes: true })) {
    if (entry.isDirectory()) cpSync(join(SKILLS_DIR, entry.name), join(workspace, '.agents', 'skills', entry.name), { recursive: true })
  }
}

// Registers the built Weave.js Docs MCP in the project's OpenCode configuration, serving the docs of the
// local build (`prerelease`) from the eval's local server.
function registerMcp(workspace, { serverUrl, version }) {
  if (!existsSync(MCP_CLI)) throw new Error('Build the MCP first: `npm run build` in code/packages/weave-mcp')
  const command = ['node', MCP_CLI, '--docs-url', serverUrl, '--weave-version', version, '--project', workspace, '--cache-dir', join(workspace, '.mcp-cache')]
  writeWorkspaceFile(workspace, 'opencode.json', JSON.stringify({ mcp: { servers: { 'weave-docs': { type: 'local', command } } } }, null, 2))
}

// The same sentence as the project guidance block of the quickstart skill, given to every arm that compares the MCP.
const VERIFY_LINE = "After writing or changing Weave.js code, run the project's type check or build and fix every error before you finish."

const MCP_AGENTS_MD = [
  '## Weave.js: use the documentation MCP',
  '',
  'Before writing Weave.js code, use the Weave.js Docs MCP tools (search_docs, get_page, get_symbol, list_deprecated, release_notes) instead of relying on memory.',
  VERIFY_LINE,
  '',
].join('\n')

function skillList() {
  if (!existsSync(SKILLS_DIR)) return []
  return readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({ name: entry.name, task: entry.name, path: `.agents/skills/${entry.name}/SKILL.md` }))
}

/**
 * The channel configurations compared by the evals. Each one prepares a workspace.
 *   baseline         the documentation as it is today, with no guidance
 *   markdown-index   published Markdown pages and the llms.txt index, fetched over HTTP
 *   docs-on-disk     the pages unpacked in the project, with an instruction block (S1)
 *   docs-search      docs-on-disk plus a search command over the chunks
 *   docs-search-skills  docs-search plus the shipped workflow skills
 */
export const CONFIGS = {
  baseline: {
    description: 'No docs, no guidance',
    prepare() {},
  },
  'markdown-index': {
    description: 'Markdown pages and the llms.txt index over HTTP',
    needsServer: true,
    prepare(workspace, { serverUrl, version }) {
      writeWorkspaceFile(
        workspace,
        'AGENTS.md',
        [
          '## Weave.js: your training data is out of date for this version',
          '',
          `This project uses @inditextech/weave-sdk ${version}. Before writing Weave.js code, read the documentation instead of relying on memory.`,
          `Index of the pages of this version: ${serverUrl}/${version}/llms.txt`,
          `Pages of this version: ${serverUrl}/${version}/_agent/pages/<module>/<page>.md`,
          'Fetch pages with curl.',
          VERIFY_LINE,
          '',
        ].join('\n')
      )
    },
  },
  'docs-on-disk': {
    description: 'Docs on disk with an instruction block',
    prepare(workspace, context) {
      const manifest = putDocsOnDisk(workspace, context, false)
      writeWorkspaceFile(workspace, 'AGENTS.md', agentsMd({ manifest, version: context.version, searchable: false, skills: [] }))
    },
  },
  'docs-search': {
    description: 'Docs on disk plus a search command',
    prepare(workspace, context) {
      const manifest = putDocsOnDisk(workspace, context, true)
      writeWorkspaceFile(workspace, 'AGENTS.md', agentsMd({ manifest, version: context.version, searchable: true, skills: [] }))
    },
  },
  skills: {
    description: 'Markdown pages and the llms.txt index, plus the Weave.js skills installed in the project',
    needsServer: true,
    skills: true,
    prepare(workspace, context) {
      CONFIGS['markdown-index'].prepare(workspace, context)
      putSkills(workspace)
    },
  },
  mcp: {
    description: 'The Weave.js Docs MCP registered in the project, no skills',
    needsServer: true,
    prepare(workspace, context) {
      writeWorkspaceFile(workspace, 'AGENTS.md', MCP_AGENTS_MD)
      registerMcp(workspace, context)
    },
  },
  'mcp-skills': {
    description: 'The Weave.js Docs MCP registered in the project, plus the Weave.js skills',
    needsServer: true,
    skills: true,
    prepare(workspace, context) {
      writeWorkspaceFile(workspace, 'AGENTS.md', MCP_AGENTS_MD)
      registerMcp(workspace, context)
      putSkills(workspace)
    },
  },
  'docs-search-skills': {
    description: 'Docs on disk, a search command and the workflow skills',
    prepare(workspace, context) {
      const manifest = putDocsOnDisk(workspace, context, true)
      const skills = skillList()
      for (const skill of skills) cpSync(join(SKILLS_DIR, skill.name), join(workspace, '.agents', 'skills', skill.name), { recursive: true })
      writeWorkspaceFile(workspace, 'AGENTS.md', agentsMd({ manifest, version: context.version, searchable: true, skills }))
    },
  },
}
