// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

'use strict'

const { KINDS, defaultKind } = require('./kinds')

const FALSE_VALUES = new Set(['false', 'no', '0'])

function pageIdOf(page) {
  return `${page.src.module}:${page.src.relative}`
}

function isSet(value) {
  return value !== undefined && value !== null && !FALSE_VALUES.has(String(value).trim().toLowerCase())
}

function splitList(value) {
  return String(value)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

/**
 * Reads the agent metadata a page declares with `:page-kind:`, `:page-since:`,
 * `:page-deprecated:`, `:page-replaced-by:` and `:page-symbols:`.
 *
 * Optional fields are absent when the page does not declare them. `kind` always
 * has a value: the declared one, or a default derived from the page's module and
 * path. Problems are returned, not thrown, so one bad page does not hide the rest.
 *
 * @param {Object} page - Antora page (`src`, `asciidoc.attributes`)
 * @param {Set<String>} [knownPageIds] - when given, `replaced-by` must be one of them
 * @returns {{ metadata: Object, errors: String[] }}
 */
function readMetadata(page, knownPageIds) {
  const attributes = page.asciidoc?.attributes || {}
  const id = pageIdOf(page)
  const errors = []
  const metadata = {}

  const declaredKind = attributes['page-kind']
  if (declaredKind !== undefined && declaredKind !== '') {
    const kind = String(declaredKind).trim()
    if (KINDS.includes(kind)) {
      metadata.kind = kind
    } else {
      errors.push(`${id}: unknown :page-kind: "${kind}". Allowed kinds: ${KINDS.join(', ')}`)
    }
  }
  if (!metadata.kind) metadata.kind = defaultKind(page.src.module, page.src.relative)

  if (attributes['page-since']) metadata.since = String(attributes['page-since']).trim()

  if (isSet(attributes['page-deprecated'])) metadata.deprecated = true
  else if (/\(deprecated\)/i.test(page.asciidoc?.doctitle || '')) {
    errors.push(`${id}: the title says "(deprecated)" but the page does not declare :page-deprecated:`)
  }

  const replacedBy = attributes['page-replaced-by']
  if (replacedBy) {
    const target = String(replacedBy).trim()
    if (knownPageIds && !knownPageIds.has(target)) {
      errors.push(`${id}: :page-replaced-by: "${target}" is not a page of this version`)
    } else {
      metadata.replacedBy = target
    }
  }

  const symbols = attributes['page-symbols']
  if (symbols) {
    const list = splitList(symbols)
    if (list.length) metadata.symbols = list
  }

  return { metadata, errors }
}

module.exports = { readMetadata, pageIdOf }
