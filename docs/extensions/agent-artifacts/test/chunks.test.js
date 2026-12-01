// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

'use strict'

const assert = require('node:assert/strict')
const { describe, it } = require('node:test')
const { buildChunks } = require('../lib/chunks')
const { STICKY_HTML } = require('./helpers')

describe('buildChunks', () => {
  const chunks = buildChunks(STICKY_HTML)

  it('makes one chunk per section with its anchor', () => {
    assert.deepEqual(
      chunks.map((chunk) => chunk.id),
      ['overview', 'import']
    )
  })

  it('includes the code of a section in its chunk', () => {
    const importChunk = chunks.find((chunk) => chunk.id === 'import')
    assert.match(importChunk.markdown, /```ts\nconst x = 1;\n```/)
  })

  it('records the ancestor headings of a nested section', () => {
    const importChunk = chunks.find((chunk) => chunk.id === 'import')
    assert.deepEqual(importChunk.ancestors, ['Overview'])
    assert.equal(chunks[0].markdown, 'A sticky note node.')
  })

  it('keeps the prose before the first heading as a chunk without anchor', () => {
    const [first] = buildChunks('<div class="paragraph"><p>Intro</p></div><div class="sect1"><h2 id="a">A</h2><p>Body</p></div>')
    assert.equal(first.id, undefined)
    assert.equal(first.markdown, 'Intro')
  })

  it('drops the table of contents and icons', () => {
    const result = buildChunks('<div id="toc" class="toc"><p>toc</p></div><div class="sect1"><h2 id="a">A</h2><p>Body</p></div>')
    assert.equal(result.length, 1)
  })
})
