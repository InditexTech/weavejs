// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

'use strict'

const { parse, NodeType } = require('node-html-parser')
const { toMarkdown } = require('./markdown')

const HEADINGS = new Set(['h1', 'h2', 'h3', 'h4'])
const STRIPPED_TAGS = new Set(['svg'])
const STRIPPED_CLASSES = new Set(['toc', 'icon'])
const HEADING_SELECTOR = 'h1[id],h2[id],h3[id],h4[id]'

function collapse(text) {
  return text.replace(/\s+/g, ' ').trim()
}

function isStripped(element, tag) {
  if (STRIPPED_TAGS.has(tag)) return true
  return (element.classList?.value || []).some((cls) => STRIPPED_CLASSES.has(cls))
}

// Depth-first, in document order. A new chunk starts at every h1-h4 with an id; blocks
// are kept whole (code, tables, admonitions) so nothing a section says is lost. A wrapper
// that contains a heading is opened up, because the heading starts a new chunk.
function walk(node, chunks) {
  for (const child of node.childNodes) {
    if (child.nodeType !== NodeType.ELEMENT_NODE) continue
    const tag = child.rawTagName?.toLowerCase()
    if (isStripped(child, tag)) continue

    const id = child.getAttribute('id')
    if (HEADINGS.has(tag) && id) {
      chunks.push({ level: Number(tag[1]), heading: collapse(child.text), id, parts: [] })
    } else if (child.querySelector(HEADING_SELECTOR)) {
      walk(child, chunks)
    } else {
      chunks[chunks.length - 1].parts.push(child.outerHTML)
    }
  }
}

/**
 * Splits a page's HTML into heading-delimited sections converted to Markdown, code
 * included. Each chunk: `{ heading, id, ancestors, markdown }`; the text before the
 * first heading has no heading or id. Sections with no content of their own are dropped.
 */
function buildChunks(html) {
  const chunks = [{ level: 0, heading: undefined, id: undefined, parts: [] }]
  walk(parse(html), chunks)

  const stack = []
  const result = []
  for (const chunk of chunks) {
    const ancestors = chunk.level === 0 ? [] : stack.slice(0, chunk.level - 1).filter(Boolean)
    if (chunk.level > 0) {
      stack[chunk.level - 1] = chunk.heading
      stack.length = chunk.level
    }
    const markdown = toMarkdown(chunk.parts.join('\n'))
    if (!markdown) continue
    result.push({ heading: chunk.heading, id: chunk.id, ancestors, markdown })
  }
  return result
}

module.exports = { buildChunks }
