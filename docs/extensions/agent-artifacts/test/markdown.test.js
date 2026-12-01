// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

'use strict'

const assert = require('node:assert/strict')
const { describe, it } = require('node:test')
const { pageMarkdown, toMarkdown, withFenceLanguage } = require('../lib/markdown')
const { CODE } = require('./helpers')

describe('toMarkdown', () => {
  it('keeps the language of a fenced block', () => {
    assert.match(toMarkdown(CODE), /```ts\nconst x = 1;\n```/)
  })

  it('leaves code that already has a language class alone', () => {
    const html = '<pre><code class="language-sh" data-lang="shell">ls</code></pre>'
    assert.equal(withFenceLanguage(html), html)
  })

  it('leaves a block without a declared language without one', () => {
    assert.match(toMarkdown('<pre><code>plain</code></pre>'), /```\nplain\n```/)
  })
})

describe('pageMarkdown', () => {
  it('starts with the title and the source URL', () => {
    const md = pageMarkdown({ title: 'Sticky', url: 'https://x/5.12.0/sdk/sticky/', metadata: {}, html: '<p>Hi</p>' })
    assert.ok(md.startsWith('# Sticky\n\nSource: https://x/5.12.0/sdk/sticky/\n'))
  })

  it('adds a deprecation notice with the replacement', () => {
    const md = pageMarkdown({
      title: 'Pen',
      url: 'https://x/',
      metadata: { deprecated: true, replacedBy: 'main:build/actions/brush-tool.adoc' },
      replacedByUrl: 'https://x/5.12.0/_agent/pages/main/build/actions/brush-tool.md',
      html: '<p>Hi</p>',
    })
    assert.match(md, /> \*\*Deprecated\.\*\* Use \[main:build\/actions\/brush-tool\.adoc\]\(https:\/\/x\/5\.12\.0\/_agent\/pages\/main\/build\/actions\/brush-tool\.md\) instead\./)
  })
})
