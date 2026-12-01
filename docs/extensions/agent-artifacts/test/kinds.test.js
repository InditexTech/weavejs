// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

'use strict'

const assert = require('node:assert/strict')
const { describe, it } = require('node:test')
const { KINDS, defaultKind } = require('../lib/kinds')

describe('defaultKind', () => {
  const cases = [
    ['main', 'build/nodes/sticky-note.adoc', 'node'],
    ['main', 'build/actions/rectangle-tool.adoc', 'action'],
    ['main', 'build/plugins/stage-zoom.adoc', 'plugin'],
    ['main', 'build/stores/websockets-store.adoc', 'store'],
    ['main', 'build/nodes/index.adoc', 'overview'],
    ['main', 'build/index.adoc', 'overview'],
    ['main', 'build/weave.adoc', 'guide'],
    ['main', 'build/server-side-rendering.adoc', 'guide'],
    ['main', 'quickstart.adoc', 'guide'],
    ['main', 'manual-installation/frontend/room-page.adoc', 'guide'],
    ['main', 'architecture.adoc', 'overview'],
    ['main', 'index.adoc', 'overview'],
    ['main', 'release-notes/5.9.0.adoc', 'release-notes'],
    ['main', 'release-notes/index.adoc', 'release-notes'],
    ['main', 'changelog/index.adoc', 'release-notes'],
    ['sdk', 'api-reference/nodes/sticky-note.adoc', 'node'],
    ['sdk', 'api-reference/actions/brush-tool.adoc', 'action'],
    ['sdk', 'api-reference/plugins/brush-lab.adoc', 'plugin'],
    ['sdk', 'api-reference/nodes/index.adoc', 'overview'],
    ['sdk', 'api-reference/weave/index.adoc', 'reference'],
    ['sdk', 'api-reference/weave/events.adoc', 'reference'],
    ['sdk', 'index.adoc', 'guide'],
    ['sdk', 'setup.adoc', 'guide'],
    ['store-websockets', 'index.adoc', 'store'],
    ['store-websockets', 'api-reference/server/weave-websockets-server.adoc', 'store'],
    ['store-websockets', 'setup.adoc', 'guide'],
    ['react', 'api-reference/hooks/use-weave.adoc', 'reference'],
    ['react', 'setup.adoc', 'guide'],
    ['types', 'api-reference/types.adoc', 'reference'],
    ['somewhere-new', 'anything.adoc', 'guide'],
  ]
  for (const [module, relative, expected] of cases) {
    it(`${module}:${relative} -> ${expected}`, () => {
      assert.equal(defaultKind(module, relative), expected)
    })
  }

  it('only ever returns an allowed kind', () => {
    for (const [module, relative] of cases) assert.ok(KINDS.includes(defaultKind(module, relative)))
  })
})
