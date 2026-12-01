// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

'use strict'

const assert = require('node:assert/strict')
const { describe, it } = require('node:test')
const { INDEX_BUDGET_BYTES, buildAgentIndex, buildVersionsFile, generateVersion } = require('../lib/generate')
const { componentOf, page, STICKY_HTML } = require('./helpers')

const BASE = 'https://example.org/weavejs'

function pagesFor(version) {
  return [
    page({ version, module: 'main', relative: 'index.adoc', title: 'About', attributes: { description: 'Overview' } }),
    page({ version, module: 'main', relative: 'build/nodes/sticky-note.adoc', title: 'Sticky Note', html: STICKY_HTML, attributes: { description: 'Sticky notes', 'page-since': '5.9.0', 'page-symbols': 'WeaveStickyNoteNode' } }),
    page({ version, module: 'main', relative: 'build/actions/brush-tool.adoc', title: 'Brush Tool', attributes: { description: 'Paint' } }),
    page({ version, module: 'main', relative: 'build/actions/pen-tool.adoc', title: 'Pen Tool', attributes: { 'page-deprecated': '', 'page-replaced-by': 'main:build/actions/brush-tool.adoc' } }),
    page({ version, module: 'main', relative: 'release-notes/index.adoc', title: 'Release notes' }),
    page({ version, module: 'main', relative: 'release-notes/5.9.0.adoc', title: 'v5.9.0' }),
    page({ version, module: 'ROOT', relative: 'index.adoc', title: 'Home', attributes: { 'page-layout': 'home-single' } }),
    page({ version, module: 'ROOT', relative: 'index-2-cols.adoc', title: 'Home 2', attributes: { 'page-layout': 'home' } }),
  ]
}

function run(version = '5.12.0', component = componentOf([{ version: '5.12.0' }, { version: '5.11.0' }, { version: 'prerelease', prerelease: true }])) {
  const componentVersion = component.versions.find((v) => v.version === version)
  const pages = component.versions.flatMap((v) => pagesFor(v.version))
  return { component, componentVersion, ...generateVersion({ component, componentVersion, pages, baseUrl: BASE, isLatest: true }) }
}

function fileOf(result, path) {
  return result.files.find((file) => file.path === path)
}

describe('generateVersion', () => {
  const result = run()

  it('publishes a Markdown rendition of every page under the version, mirroring module and path', () => {
    const paths = result.files.map((file) => file.path)
    assert.ok(paths.includes('5.12.0/_agent/pages/main/build/nodes/sticky-note.md'))
    assert.ok(paths.includes('5.12.0/_agent/pages/main/release-notes/5.9.0.md'))
  })

  it('does not publish the landing page', () => {
    assert.ok(!result.files.some((file) => file.path.includes('/pages/ROOT/')))
    assert.ok(!result.entries.some((entry) => entry.module === 'ROOT'))
  })

  it('puts the title and source URL at the top of a page and keeps code with its language', () => {
    const md = fileOf(result, '5.12.0/_agent/pages/main/build/nodes/sticky-note.md').contents.toString()
    assert.ok(md.startsWith('# Sticky Note\n\nSource: https://example.org/weavejs/5.12.0/main/build/nodes/sticky-note/\n'))
    assert.match(md, /```ts\nconst x = 1;\n```/)
  })

  it('writes a manifest entry per page with metadata, and leaves undeclared optional fields out', () => {
    const manifest = JSON.parse(fileOf(result, '5.12.0/_agent/manifest.json').contents)
    const sticky = manifest.pages.find((p) => p.id === 'main:build/nodes/sticky-note.adoc')
    assert.deepEqual(sticky, {
      id: 'main:build/nodes/sticky-note.adoc',
      title: 'Sticky Note',
      module: 'main',
      kind: 'node',
      url: 'https://example.org/weavejs/5.12.0/main/build/nodes/sticky-note/',
      markdown: 'https://example.org/weavejs/5.12.0/_agent/pages/main/build/nodes/sticky-note.md',
      description: 'Sticky notes',
      since: '5.9.0',
      symbols: ['WeaveStickyNoteNode'],
    })
    const brush = manifest.pages.find((p) => p.id === 'main:build/actions/brush-tool.adoc')
    for (const field of ['since', 'deprecated', 'replacedBy', 'symbols']) assert.ok(!(field in brush), field)
  })

  it('flags a deprecated page with its replacement', () => {
    const manifest = JSON.parse(fileOf(result, '5.12.0/_agent/manifest.json').contents)
    const pen = manifest.pages.find((p) => p.id === 'main:build/actions/pen-tool.adoc')
    assert.equal(pen.deprecated, true)
    assert.equal(pen.replacedBy, 'main:build/actions/brush-tool.adoc')
    const md = fileOf(result, '5.12.0/_agent/pages/main/build/actions/pen-tool.md').contents.toString()
    assert.match(md, /\*\*Deprecated\.\*\*/)
  })

  it('identifies release notes by kind', () => {
    const manifest = JSON.parse(fileOf(result, '5.12.0/_agent/manifest.json').contents)
    assert.equal(manifest.pages.find((p) => p.id === 'main:release-notes/5.9.0.adoc').kind, 'release-notes')
  })

  it('writes chunks that include code and address their section', () => {
    const lines = fileOf(result, '5.12.0/_agent/chunks.jsonl').contents.toString().trim().split('\n').map((l) => JSON.parse(l))
    const chunk = lines.find((c) => c.id === 'main:build/nodes/sticky-note.adoc#import')
    assert.match(chunk.content, /const x = 1;/)
    assert.equal(chunk.url, 'https://example.org/weavejs/5.12.0/main/build/nodes/sticky-note/#import')
    assert.deepEqual(chunk.hierarchy, ['Framework', 'Overview'])
  })

  it('never mixes versions: every URL in a version points at that version', () => {
    const manifest = JSON.parse(fileOf(result, '5.12.0/_agent/manifest.json').contents)
    for (const entry of manifest.pages) {
      assert.ok(entry.url.startsWith(`${BASE}/5.12.0/`), entry.url)
      assert.ok(entry.markdown.startsWith(`${BASE}/5.12.0/_agent/`), entry.markdown)
    }
    const chunks = fileOf(result, '5.12.0/_agent/chunks.jsonl').contents.toString().trim().split('\n').map((l) => JSON.parse(l))
    for (const chunk of chunks) assert.ok(chunk.url.startsWith(`${BASE}/5.12.0/`), chunk.url)
  })
})

describe('generateVersion ordering', () => {
  it('produces identical artifacts whatever order Antora hands the pages in', () => {
    const component = componentOf([{ version: '5.12.0' }])
    const componentVersion = component.versions[0]
    const pages = pagesFor('5.12.0')
    const a = generateVersion({ component, componentVersion, pages, baseUrl: BASE, isLatest: true })
    const b = generateVersion({ component, componentVersion, pages: pages.slice().reverse(), baseUrl: BASE, isLatest: true })
    const byPath = (result) => Object.fromEntries(result.files.map((f) => [f.path, f.contents.toString()]))
    assert.deepEqual(byPath(a), byPath(b))
  })
})

describe('buildVersionsFile', () => {
  it('marks exactly one stable version as latest and the prerelease as prerelease', () => {
    const component = componentOf([{ version: '5.12.0' }, { version: '5.11.0' }, { version: 'prerelease', prerelease: true }])
    const { contents } = buildVersionsFile({ components: [component], baseUrl: BASE })
    const { versions } = JSON.parse(contents)
    assert.equal(versions.filter((v) => v.latest).length, 1)
    assert.equal(versions.find((v) => v.latest).version, '5.12.0')
    assert.equal(versions.find((v) => v.version === 'prerelease').prerelease, true)
    assert.equal(versions[0].url, `${BASE}/5.12.0/`)
  })

  it('marks nothing latest when there is no stable release', () => {
    const component = componentOf([{ version: 'prerelease', prerelease: true }])
    const { versions } = JSON.parse(buildVersionsFile({ components: [component], baseUrl: BASE }).contents)
    assert.equal(versions.filter((v) => v.latest).length, 0)
  })
})

describe('buildAgentIndex', () => {
  const result = run()
  const index = buildAgentIndex({
    component: result.component,
    componentVersion: result.componentVersion,
    entries: result.entries,
    moduleTitles: result.moduleTitles,
    summary: 'Summary line',
    baseUrl: BASE,
  })
  const text = index.file.contents.toString()

  it('lists pages grouped by module with their Markdown URLs and descriptions', () => {
    assert.equal(index.file.path, '_agent/index.md')
    assert.match(text, /## Framework/)
    assert.match(text, /- \[Sticky Note\]\(https:\/\/example\.org\/weavejs\/5\.12\.0\/_agent\/pages\/main\/build\/nodes\/sticky-note\.md\): Sticky notes/)
    assert.match(text, /> Summary line/)
  })

  it('leaves release notes out and points to their index', () => {
    assert.ok(!text.includes('v5.9.0'))
    assert.match(text, /Release notes: https:\/\/example\.org\/weavejs\/5\.12\.0\/_agent\/pages\/main\/release-notes\/index\.md/)
  })

  it('describes only that version', () => {
    assert.ok(!text.includes('/5.11.0/'))
    assert.ok(!text.includes('/prerelease/main'))
  })

  it('stays under the budget for a normal site and is flagged when it is not', () => {
    assert.equal(index.overBudget, false)
    const many = Array.from({ length: 800 }, (_, i) => ({
      id: `main:p${i}.adoc`,
      title: `Page ${i}`,
      module: 'main',
      kind: 'guide',
      markdown: `${BASE}/5.12.0/_agent/pages/main/p${i}.md`,
      description: 'x'.repeat(40),
    }))
    const big = buildAgentIndex({ component: result.component, componentVersion: result.componentVersion, entries: many, moduleTitles: result.moduleTitles, baseUrl: BASE })
    assert.equal(big.overBudget, true)
    assert.ok(big.size > INDEX_BUDGET_BYTES)
  })
})
