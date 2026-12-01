// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

'use strict'

const assert = require('node:assert/strict')
const { describe, it } = require('node:test')
const { readMetadata } = require('../lib/metadata')
const { page } = require('./helpers')

describe('readMetadata', () => {
  it('derives the kind and leaves optional fields absent when nothing is declared', () => {
    const { metadata, errors } = readMetadata(page({ module: 'main', relative: 'build/nodes/star.adoc' }))
    assert.deepEqual(metadata, { kind: 'node' })
    assert.deepEqual(errors, [])
  })

  it('reads declared metadata', () => {
    const { metadata } = readMetadata(
      page({
        relative: 'build/nodes/sticky-note.adoc',
        attributes: {
          'page-kind': 'node',
          'page-since': '5.9.0',
          'page-symbols': 'WeaveStickyNoteNode, STICKY_NOTE_PASTEL_COLORS',
        },
      })
    )
    assert.deepEqual(metadata, { kind: 'node', since: '5.9.0', symbols: ['WeaveStickyNoteNode', 'STICKY_NOTE_PASTEL_COLORS'] })
  })

  it('marks a page deprecated with its replacement', () => {
    const known = new Set(['main:build/actions/brush-tool.adoc'])
    const { metadata, errors } = readMetadata(
      page({ attributes: { 'page-deprecated': '', 'page-replaced-by': 'main:build/actions/brush-tool.adoc' } }),
      known
    )
    assert.equal(metadata.deprecated, true)
    assert.equal(metadata.replacedBy, 'main:build/actions/brush-tool.adoc')
    assert.deepEqual(errors, [])
  })

  it('reports a page whose title says deprecated but which does not declare it', () => {
    const { metadata, errors } = readMetadata(page({ relative: 'build/actions/pen-tool.adoc', title: 'Pen Tool (deprecated)' }))
    assert.equal(metadata.deprecated, undefined)
    assert.match(errors[0], /main:build\/actions\/pen-tool\.adoc: the title says "\(deprecated\)"/)
  })

  it('does not treat `false` as deprecated', () => {
    const { metadata } = readMetadata(page({ attributes: { 'page-deprecated': 'false' } }))
    assert.equal(metadata.deprecated, undefined)
  })

  it('reports an unknown kind, naming the page and the allowed kinds, and falls back to the default', () => {
    const { metadata, errors } = readMetadata(page({ module: 'main', relative: 'build/nodes/star.adoc', attributes: { 'page-kind': 'widget' } }))
    assert.equal(metadata.kind, 'node')
    assert.equal(errors.length, 1)
    assert.match(errors[0], /main:build\/nodes\/star\.adoc/)
    assert.match(errors[0], /widget/)
    assert.match(errors[0], /node, action, plugin, store, guide, reference, release-notes, overview/)
  })

  it('reports a replacement that is not a page of the version', () => {
    const { metadata, errors } = readMetadata(page({ attributes: { 'page-replaced-by': 'main:nope.adoc' } }), new Set(['main:index.adoc']))
    assert.equal(metadata.replacedBy, undefined)
    assert.match(errors[0], /not a page of this version/)
  })
})
