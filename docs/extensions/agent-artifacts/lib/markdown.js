// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

'use strict'

// docouture's converter is deep-imported: its package has no `exports` map, so this
// works with the pinned version, but it is private API (see the import-smoke test).
const htmlToMarkdown = require('@inditextech/docouture-antora-extensions/lib/html-to-markdown')

// Shiki emits `<code data-lang="ts">`; docouture's converter only reads a `language-*`
// class (InditexTech/docouture#319). Add the class so fences keep their language.
function withFenceLanguage(html) {
  return html.replace(/<code([^>]*)>/g, (tag, attributes) => {
    if (/\sclass\s*=/.test(attributes)) return tag
    const match = /\sdata-lang="([^"]+)"/.exec(attributes)
    return match ? `<code${attributes} class="language-${match[1]}">` : tag
  })
}

function toMarkdown(html) {
  return htmlToMarkdown(withFenceLanguage(html))
}

/**
 * Markdown rendition of one page: title, source URL, a deprecation notice when the
 * page declares one, then the converted body.
 */
function pageMarkdown({ title, url, metadata, replacedByUrl, html }) {
  const lines = [`# ${title}`, '', `Source: ${url}`, '']
  if (metadata.deprecated) {
    const replacement = metadata.replacedBy ? ` Use ${replacedByUrl ? `[${metadata.replacedBy}](${replacedByUrl})` : metadata.replacedBy} instead.` : ''
    lines.push(`> **Deprecated.**${replacement}`, '')
  }
  lines.push(toMarkdown(html))
  return lines.join('\n') + '\n'
}

module.exports = { toMarkdown, pageMarkdown, withFenceLanguage }
