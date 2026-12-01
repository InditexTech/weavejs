// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

'use strict'

const assert = require('node:assert/strict')
const { describe, it } = require('node:test')
const { rewriteLinks } = require('../lib/links')

const pageUrl = 'https://example.org/weavejs/5.12.0/main/build/nodes/sticky-note/'
const markdownByPageUrl = new Map([
  ['https://example.org/weavejs/5.12.0/sdk/api-reference/weave', 'https://example.org/weavejs/5.12.0/_agent/pages/sdk/api-reference/weave/index.md'],
  ['https://example.org/weavejs/5.12.0/main/release-notes', 'https://example.org/weavejs/5.12.0/_agent/pages/main/release-notes/index.md'],
])
const rewrite = (html) => rewriteLinks(html, { pageUrl, markdownByPageUrl })

describe('rewriteLinks', () => {
  it('points a link to a page of the same version at its Markdown, keeping the anchor', () => {
    assert.equal(
      rewrite('<a href="../../../../sdk/api-reference/weave/#start">Weave</a>'),
      '<a href="https://example.org/weavejs/5.12.0/_agent/pages/sdk/api-reference/weave/index.md#start">Weave</a>'
    )
    assert.equal(
      rewrite('<a href="../../../release-notes/">notes</a>'),
      '<a href="https://example.org/weavejs/5.12.0/_agent/pages/main/release-notes/index.md">notes</a>'
    )
  })

  it('makes other relative links and images absolute', () => {
    assert.equal(
      rewrite('<img src="../../../../_images/nodes/poster.png" alt="x">'),
      '<img src="https://example.org/weavejs/5.12.0/_images/nodes/poster.png" alt="x">'
    )
    assert.equal(rewrite('<a href="../star/">star</a>'), '<a href="https://example.org/weavejs/5.12.0/main/build/nodes/star/">star</a>')
  })

  it('leaves external links, mailto and same-page anchors alone', () => {
    const html = '<a href="https://konvajs.org/">k</a><a href="mailto:a@b.c">m</a><a href="#usage">u</a>'
    assert.equal(rewrite(html), html)
  })

  it('works when the site has no URL (site-root-relative page URL)', () => {
    const out = rewriteLinks('<a href="../star/">s</a>', { pageUrl: '/5.12.0/main/build/nodes/sticky-note/', markdownByPageUrl: new Map() })
    assert.equal(out, '<a href="/5.12.0/main/build/nodes/star/">s</a>')
  })
})
