// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

'use strict'

const assert = require('node:assert/strict')
const { format } = require('node:util')
const { describe, it } = require('node:test')
const { register } = require('..')
const { componentOf, page, STICKY_HTML } = require('./helpers')

function fakeContext() {
  const handlers = new Map()
  const errors = []
  const logger = { info() {}, warn() {}, debug() {}, error: (...args) => errors.push(format(...args)) }
  return { errors, handlers, getLogger: () => logger, on: (event, fn) => handlers.set(event, fn) }
}

describe('register', () => {
  it('imports docouture internals it relies on', () => {
    assert.equal(typeof require('@inditextech/docouture-antora-extensions/lib/html-to-markdown'), 'function')
    assert.equal(typeof require('@inditextech/docouture-antora-extensions/lib/site-url'), 'function')
    assert.equal(typeof require('node-html-parser').parse, 'function')
  })

  it('adds the artifacts to the site catalog on navigationBuilt and logs problems as errors', () => {
    const context = fakeContext()
    register(context)
    const component = componentOf([{ version: '5.12.0' }])
    const pages = [
      page({ relative: 'build/nodes/sticky-note.adoc', title: 'Sticky Note', html: STICKY_HTML, attributes: { 'page-kind': 'widget' } }),
    ]
    const added = []
    context.handlers.get('navigationBuilt')({
      contentCatalog: { getComponents: () => [component], getPages: (filter) => pages.filter(filter) },
      siteCatalog: { addFile: (file) => added.push(file) },
      playbook: { site: { url: 'https://example.org/weavejs' } },
    })
    const paths = added.map((file) => file.out.path)
    assert.ok(paths.includes('5.12.0/_agent/manifest.json'))
    assert.ok(paths.includes('5.12.0/_agent/chunks.jsonl'))
    assert.ok(paths.includes('_agent/versions.json'))
    assert.ok(paths.includes('_agent/index.md'))
    assert.equal(added.find((file) => file.out.path === '_agent/index.md').pub.url, '/_agent/index.md')
    assert.equal(context.errors.length, 1)
    assert.match(context.errors[0], /unknown :page-kind: "widget"/)
  })

  it('reports an oversized agent index as an error naming the budget and the size', () => {
    const context = fakeContext()
    register(context)
    const component = componentOf([{ version: '5.12.0' }])
    const pages = Array.from({ length: 700 }, (_, i) =>
      page({ relative: `guide-${i}.adoc`, title: `Guide ${i}`, attributes: { description: 'd'.repeat(60) } })
    )
    context.handlers.get('navigationBuilt')({
      contentCatalog: { getComponents: () => [component], getPages: (filter) => pages.filter(filter) },
      siteCatalog: { addFile() {} },
      playbook: { site: { url: 'https://example.org/weavejs' } },
    })
    assert.equal(context.errors.length, 1)
    assert.match(context.errors[0], /over the 40960 byte budget/)
    assert.match(context.errors[0], /is \d+ bytes/)
  })
})
