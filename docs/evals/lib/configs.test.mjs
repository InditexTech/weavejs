// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { CONFIGS } from './configs.mjs'
import { compactIndex, renderBlock } from './instructions.mjs'

function fakeSite() {
  const site = mkdtempSync(join(tmpdir(), 'weave-eval-site-'))
  const dir = join(site, 'prerelease', '_agent')
  mkdirSync(join(dir, 'pages', 'main', 'build', 'nodes'), { recursive: true })
  writeFileSync(join(dir, 'pages', 'main', 'build', 'nodes', 'sticky-note.md'), '# Sticky')
  writeFileSync(join(dir, 'chunks.jsonl'), JSON.stringify({ id: 'x', page: 'main:build/nodes/sticky-note.adoc', title: 'Sticky Note', section: 'Overview', content: 'sticky notes' }) + '\n')
  writeFileSync(
    join(dir, 'manifest.json'),
    JSON.stringify({
      pages: [
        { id: 'main:build/nodes/sticky-note.adoc', title: 'Sticky Note', kind: 'node', markdown: 'http://x/prerelease/_agent/pages/main/build/nodes/sticky-note.md' },
        { id: 'main:build/actions/pen-tool.adoc', title: 'Pen Tool (deprecated)', kind: 'action', deprecated: true, markdown: 'http://x/prerelease/_agent/pages/main/build/actions/pen-tool.md' },
        { id: 'main:release-notes/5.9.0.adoc', title: 'v5.9.0', kind: 'release-notes', markdown: 'http://x/prerelease/_agent/pages/main/release-notes/5.9.0.md' },
      ],
    })
  )
  return site
}

const workspace = () => mkdtempSync(join(tmpdir(), 'weave-eval-ws-'))
const context = (site) => ({ site, version: 'prerelease', serverUrl: 'http://127.0.0.1:1' })

describe('compactIndex', () => {
  it('lists files per directory and leaves release notes out', () => {
    const index = compactIndex(JSON.parse(readFileSync(join(fakeSite(), 'prerelease/_agent/manifest.json'), 'utf8')).pages)
    assert.match(index, /\|main\/build\/nodes:\{sticky-note\.md\}/)
    assert.ok(!index.includes('release-notes'))
  })
})

describe('renderBlock', () => {
  it('names the version, the docs root, the deprecated APIs and the search command', () => {
    const block = renderBlock({ version: '5.12.0', root: '.weave-docs', index: '|x:{a.md}', deprecated: ['Pen Tool'], searchCommand: 'node s.mjs' })
    assert.match(block, /@inditextech\/weave-sdk 5\.12\.0/)
    assert.match(block, /Deprecated: Pen Tool\./)
    assert.match(block, /node s\.mjs "<query>"/)
    assert.match(block, /\[Weave\.js Docs Index\]\|root: \.weave-docs\/pages/)
  })
})

describe('configurations', () => {
  const site = fakeSite()

  it('baseline adds nothing', () => {
    const dir = workspace()
    CONFIGS.baseline.prepare(dir, context(site))
    assert.ok(!existsSync(join(dir, 'AGENTS.md')))
  })

  it('markdown-index points at the served llms.txt index', () => {
    const dir = workspace()
    CONFIGS['markdown-index'].prepare(dir, context(site))
    assert.match(readFileSync(join(dir, 'AGENTS.md'), 'utf8'), /http:\/\/127\.0\.0\.1:1\/prerelease\/llms\.txt/)
  })

  it('docs-on-disk unpacks the pages and writes the block', () => {
    const dir = workspace()
    CONFIGS['docs-on-disk'].prepare(dir, context(site))
    assert.ok(existsSync(join(dir, '.weave-docs/pages/main/build/nodes/sticky-note.md')))
    const agents = readFileSync(join(dir, 'AGENTS.md'), 'utf8')
    assert.match(agents, /Deprecated: Pen Tool\./)
    assert.ok(!existsSync(join(dir, '.weave-docs/search.mjs')))
  })

  it('docs-search adds a working search command', async () => {
    const dir = workspace()
    CONFIGS['docs-search'].prepare(dir, context(site))
    const { spawnSync } = await import('node:child_process')
    const result = spawnSync(process.execPath, [join(dir, '.weave-docs/search.mjs'), 'sticky notes'], { encoding: 'utf8' })
    assert.equal(result.status, 0)
    assert.match(result.stdout, /main:build\/nodes\/sticky-note\.adoc/)
  })

  it('docs-search-skills also lists the skills that exist', () => {
    const dir = workspace()
    CONFIGS['docs-search-skills'].prepare(dir, context(site))
    assert.ok(existsSync(join(dir, 'AGENTS.md')))
  })
})

describe('skills and MCP configurations', () => {
  const site = fakeSite()
  const mcpBuilt = existsSync(new URL('../../../code/packages/weave-mcp/dist/cli.js', import.meta.url))

  it('skills installs the Weave.js skills in the project and keeps the markdown guidance', () => {
    const dir = workspace()
    CONFIGS.skills.prepare(dir, context(site))
    assert.ok(existsSync(join(dir, '.agents/skills/weave-quickstart/SKILL.md')))
    assert.match(readFileSync(join(dir, 'AGENTS.md'), 'utf8'), /prerelease\/llms\.txt/)
    assert.equal(CONFIGS.skills.skills, true)
  })

  ;(mcpBuilt ? it : it.skip)('mcp registers the built server against the local docs and adds no skills', () => {
    const dir = workspace()
    CONFIGS.mcp.prepare(dir, { ...context(site), version: 'prerelease' })
    const config = JSON.parse(readFileSync(join(dir, 'opencode.json'), 'utf8'))
    const command = config.mcp.servers['weave-docs'].command
    assert.equal(config.mcp.servers['weave-docs'].type, 'local')
    assert.ok(command.includes('--docs-url') && command.includes('http://127.0.0.1:1'))
    assert.ok(command.includes('--weave-version') && command.includes('prerelease'))
    assert.ok(!existsSync(join(dir, '.agents/skills')))
    assert.match(readFileSync(join(dir, 'AGENTS.md'), 'utf8'), /MCP tools/)
  })

  ;(mcpBuilt ? it : it.skip)('mcp-skills does both', () => {
    const dir = workspace()
    CONFIGS['mcp-skills'].prepare(dir, { ...context(site), version: 'prerelease' })
    assert.ok(existsSync(join(dir, 'opencode.json')))
    assert.ok(existsSync(join(dir, '.agents/skills/weave-upgrade/SKILL.md')))
  })
})
