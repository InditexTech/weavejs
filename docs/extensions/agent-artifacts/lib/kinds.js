// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

'use strict'

// What a page is about. `node`, `action`, `plugin` and `store` cover both the guide
// page (module `main`) and the API reference page (module `sdk`, `store-*`); the
// manifest's `module` tells them apart.
const KINDS = ['node', 'action', 'plugin', 'store', 'guide', 'reference', 'release-notes', 'overview']

const OVERVIEW_PAGES = new Set(['index', 'architecture', 'application-structure', 'glossary', 'roadmap', 'contributing'])

function withoutExtension(relative) {
  return relative.replace(/\.adoc$/, '')
}

function isSectionIndex(path) {
  return path === 'index' || path.endsWith('/index')
}

// Rules are ordered; the first match wins. `path` has no `.adoc` extension.
function mainKind(path) {
  if (path.startsWith('release-notes/') || path.startsWith('changelog')) return 'release-notes'
  if (path.startsWith('build/')) {
    if (isSectionIndex(path)) return 'overview'
    if (path.startsWith('build/nodes/')) return 'node'
    if (path.startsWith('build/actions/')) return 'action'
    if (path.startsWith('build/plugins/')) return 'plugin'
    if (path.startsWith('build/stores/')) return 'store'
    return 'guide'
  }
  if (OVERVIEW_PAGES.has(path)) return 'overview'
  return 'guide'
}

function sdkKind(path) {
  if (path === 'index' || path === 'setup') return 'guide'
  if (!path.startsWith('api-reference/')) return 'guide'
  if (/^api-reference\/(nodes|actions|plugins)\/index$/.test(path)) return 'overview'
  if (path.startsWith('api-reference/nodes/')) return 'node'
  if (path.startsWith('api-reference/actions/')) return 'action'
  if (path.startsWith('api-reference/plugins/')) return 'plugin'
  return 'reference'
}

/**
 * Default kind of a page when it declares none, derived from its module and path.
 *
 * @param {String} module
 * @param {String} relative - path under the module's `pages/`, e.g. `build/nodes/star.adoc`
 * @returns {String} one of KINDS
 */
function defaultKind(module, relative) {
  const path = withoutExtension(relative)
  if (module === 'main') return mainKind(path)
  if (module === 'sdk') return sdkKind(path)
  if (module.startsWith('store-')) return path === 'setup' ? 'guide' : 'store'
  if (path === 'index' || path === 'setup') return 'guide'
  return path.startsWith('api-reference/') ? 'reference' : 'guide'
}

module.exports = { KINDS, defaultKind }
